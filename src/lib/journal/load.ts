import { createClient } from "@/lib/supabase/server";
import { quotes as fetchQuotes } from "@/lib/market/data";
import {
  buildPositions, isOpen, sectorSummary, totals, valuePositions,
  type Entry, type Quote, type SectorRow, type Totals, type ValuedPosition,
} from "./engine";
import { ENTRY_COLUMNS, tickerFor, toEntry } from "./shared";
import { loadSectorLookup } from "./sectors";

export type Portfolio = { id: string; name: string };

export type JournalData =
  | { setupNeeded: true }
  | {
      setupNeeded: false;
      portfolios: Portfolio[];
      selected: string; // portfolio id or "all"
      entries: Entry[]; // for the selected portfolio(s)
      rows: ValuedPosition[];
      totals: Totals;
      sectors: SectorRow[];
      sharing: { optedIn: boolean; returnPct: number | null };
    };

/** Portfolios and all entries, without prices (for the entry form and settings). */
export async function loadBasics(): Promise<{ setupNeeded: true } | { setupNeeded: false; portfolios: Portfolio[]; entries: Entry[]; sharing: { optedIn: boolean; returnPct: number | null; updatedAt: string | null } }> {
  const supabase = await createClient();
  const [pf, en, sh] = await Promise.all([
    supabase.from("journal_portfolios").select("id, name").order("created_at"),
    supabase.from("journal_entries").select(ENTRY_COLUMNS).order("trade_date").order("created_at"),
    supabase.from("journal_returns").select("opted_in, return_pct, updated_at").maybeSingle<{ opted_in: boolean; return_pct: number | null; updated_at: string }>(),
  ]);
  if (pf.error || en.error) return { setupNeeded: true };
  let portfolios = (pf.data ?? []) as Portfolio[];
  if (portfolios.length === 0) {
    const created = await supabase.from("journal_portfolios").insert({ name: "My portfolio" }).select("id, name");
    portfolios = (created.data ?? []) as Portfolio[];
  }
  return {
    setupNeeded: false,
    portfolios,
    entries: (en.data ?? []).map((r) => toEntry(r as Record<string, unknown>)),
    sharing: { optedIn: !!sh.data?.opted_in, returnPct: sh.data?.return_pct ?? null, updatedAt: sh.data?.updated_at ?? null },
  };
}

/** Everything the journal screens need, for the signed-in member only (enforced by row-level security). */
export async function loadJournal(portfolioParam?: string): Promise<JournalData> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { setupNeeded: true };

  let { data: portfolios, error } = await supabase.from("journal_portfolios").select("id, name").order("created_at");
  if (error) return { setupNeeded: true };
  if (!portfolios || portfolios.length === 0) {
    const created = await supabase.from("journal_portfolios").insert({ name: "My portfolio" }).select("id, name");
    portfolios = created.data ?? [];
  }
  const list = (portfolios ?? []) as Portfolio[];
  const selected = portfolioParam && list.some((p) => p.id === portfolioParam) ? portfolioParam : "all";

  const [{ data: entryRows }, { data: share }, sectorOf] = await Promise.all([
    supabase.from("journal_entries").select(ENTRY_COLUMNS).order("trade_date").order("created_at"),
    supabase.from("journal_returns").select("opted_in, return_pct").maybeSingle<{ opted_in: boolean; return_pct: number | null }>(),
    loadSectorLookup(),
  ]);
  const all = (entryRows ?? []).map((r) => toEntry(r as Record<string, unknown>));
  const entries = selected === "all" ? all : all.filter((e) => e.portfolio_id === selected);

  // Positions are per portfolio (each account has its own FIFO), then merged per stock for display.
  const perPortfolio = (es: Entry[]) => {
    const byPf = new Map<string, Entry[]>();
    for (const e of es) byPf.set(e.portfolio_id, [...(byPf.get(e.portfolio_id) ?? []), e]);
    return [...byPf.values()].flatMap((g) => safePositions(g));
  };
  const allPositions = perPortfolio(all);
  const open = allPositions.filter(isOpen);
  const q = await fetchQuotes(open.map((p) => tickerFor(p.exchange, p.symbol)));
  const quoteMap = new Map<string, Quote>();
  for (const p of open) {
    const hit = q.get(tickerFor(p.exchange, p.symbol));
    if (hit) quoteMap.set(p.key, hit);
  }

  const shownPositions = selected === "all" ? allPositions : perPortfolio(entries);
  const rows = valuePositions(mergeByStock(shownPositions), quoteMap, sectorOf);
  const t = totals(rows);

  // Keep the member's shared % fresh when they have opted in (whole journal, all portfolios).
  let returnPct = share?.return_pct ?? null;
  if (share?.opted_in) {
    const overall = selected === "all" ? t : totals(valuePositions(mergeByStock(allPositions), quoteMap, sectorOf));
    if (overall.priced && overall.returnPct !== null) {
      returnPct = Math.round(overall.returnPct * 100) / 100;
      await supabase.from("journal_returns").update({ return_pct: returnPct, updated_at: new Date().toISOString() }).eq("user_id", user.id);
    }
  }

  return {
    setupNeeded: false,
    portfolios: list,
    selected,
    entries,
    rows: rows.sort((a, b) => (b.value ?? 0) - (a.value ?? 0) || b.realised - a.realised),
    totals: t,
    sectors: sectorSummary(rows),
    sharing: { optedIn: !!share?.opted_in, returnPct },
  };
}

// A stock whose entries don't add up (shouldn't happen: the API checks) is skipped rather than breaking the page.
function safePositions(entries: Entry[]) {
  try {
    return buildPositions(entries);
  } catch {
    const ok: ReturnType<typeof buildPositions> = [];
    const keys = [...new Set(entries.map((e) => `${e.exchange}:${e.symbol}`))];
    for (const k of keys) {
      try {
        ok.push(...buildPositions(entries.filter((e) => `${e.exchange}:${e.symbol}` === k)));
      } catch {
        /* skip */
      }
    }
    return ok;
  }
}

/** Same stock held in two portfolios → one row with combined figures. */
function mergeByStock(positions: ReturnType<typeof buildPositions>) {
  const map = new Map<string, (typeof positions)[number]>();
  for (const p of positions) {
    const m = map.get(p.key);
    if (!m) {
      map.set(p.key, { ...p, lots: [...p.lots], sells: [...p.sells], entries: [...p.entries] });
      continue;
    }
    m.qty += p.qty;
    m.invested += p.invested;
    m.realised += p.realised;
    m.soldCost += p.soldCost;
    m.lots.push(...p.lots);
    m.sells.push(...p.sells);
    m.entries.push(...p.entries);
    m.avgCost = m.qty > 1e-6 ? m.invested / m.qty : 0;
  }
  return [...map.values()];
}
