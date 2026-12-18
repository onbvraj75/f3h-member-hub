import { NextResponse } from "next/server";
import { stockRow } from "@/lib/market/data";
import { isValidSymbol, normalizeSymbol } from "@/lib/market/custom";

// Tells the admin screen which typed symbols Yahoo Finance knows on NSE.
export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("symbols") ?? "";
  const symbols = raw.split(",").map(normalizeSymbol).filter(isValidSymbol).slice(0, 5);
  const rows = await Promise.all(symbols.map(stockRow));
  return NextResponse.json({
    results: symbols.map((s, i) => ({ symbol: s, found: rows[i] !== null, name: rows[i]?.name ?? null, price: rows[i]?.price ?? null })),
  });
}
