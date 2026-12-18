import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { quote } from "@/lib/market/data";
import { companyKey, loadListings } from "@/lib/journal/listings";
import { tickerFor } from "@/lib/journal/shared";
import { cleanSymbol } from "@/lib/journal/importer";

// Matches stocks from a broker file to NSE/BSE symbols: by ISIN, then by symbol, then by company name.
type Item = { key: string; rawSymbol: string; isin: string | null; name: string | null; exchange: "NSE" | "BSE" };
type Match = { symbol: string; exchange: "NSE" | "BSE"; how: "isin" | "symbol" | "name" };

const VALID = /^[A-Z0-9][A-Z0-9&-]{0,19}$/;

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { items?: Item[] };
  const items = (body.items ?? []).slice(0, 400);

  const listings = await loadListings();
  const byIsin = new Map(listings.map((l) => [l.isin, l]));
  const bySymbol = new Set(listings.map((l) => l.symbol));
  const byName = new Map(listings.map((l) => [companyKey(l.name), l]));

  const out: Record<string, Match | null> = {};
  const toCheck: Item[] = [];
  for (const it of items) {
    const sym = cleanSymbol(it.rawSymbol ?? "");
    const hit = it.isin ? byIsin.get(it.isin) : undefined;
    if (hit) out[it.key] = { symbol: hit.symbol, exchange: "NSE", how: "isin" };
    else if (it.exchange === "NSE" && bySymbol.has(sym)) out[it.key] = { symbol: sym, exchange: "NSE", how: "symbol" };
    else if (it.name && byName.has(companyKey(it.name))) out[it.key] = { symbol: byName.get(companyKey(it.name))!.symbol, exchange: "NSE", how: "name" };
    else toCheck.push(it);
  }

  // Not in NSE's list (or the list was unavailable): ask the price feed whether the symbol trades.
  await Promise.all(
    toCheck.slice(0, 60).map(async (it) => {
      const sym = cleanSymbol(it.rawSymbol ?? "");
      if (!VALID.test(sym)) return (out[it.key] = null);
      for (const ex of it.exchange === "BSE" ? (["BSE", "NSE"] as const) : (["NSE", "BSE"] as const)) {
        if (await quote(tickerFor(ex, sym))) return (out[it.key] = { symbol: sym, exchange: ex, how: "symbol" });
      }
      out[it.key] = null;
    }),
  );
  for (const it of toCheck) if (!(it.key in out)) out[it.key] = null;
  return NextResponse.json({ matches: out, listAvailable: listings.length > 0 });
}
