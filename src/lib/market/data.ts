import { completedWeekChange, ema, lastCompletedWeekMonday, pctChange, rsi } from "./indicators";
import { SECTORS, type Sector } from "./sectors";
import { parseConstituentCsv, screenChecks, volumeRatio, type ScreenChecks } from "./screen";

// Free end-of-day data from Yahoo Finance's chart endpoint (no API key). Prices are delayed ~15 min.
// Responses are cached by Next.js for 15 minutes, so a busy page makes few upstream calls.

const REVALIDATE_SECONDS = 900;
const HOSTS = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];
const CONCURRENCY = 8; // parallel Yahoo requests, to stay clear of rate limits on big sectors

export type Series = { closes: number[]; highs: number[]; volumes: number[]; timestamps: number[]; price: number | null };

// weekChange = equal-weight average of the sector's stocks over the last completed Mon–Fri week (IST)
export type SectorPerf = { id: string; name: string; weekChange: number; stocks: number };
export type WeekRange = { from: number; to: number }; // first and last trading day of that week (ms)

export type StockRow = {
  symbol: string;
  name: string;
  price: number;
  weekChange: number; // last completed Mon–Fri week
  high52: number;
  fromHigh: number; // % below the 52-week high (0 or negative)
  rsi14: number | null;
  ema20: number | null;
  ema100: number | null;
  volume: number | null; // latest session
  volRatio: number | null; // latest volume ÷ 20-day average
  checks: ScreenChecks;
};

// A fixed date window (seconds) instead of a rolling range. Its URL changes every week, so a cached
// response from before the weekly switch can never be served after it.
type Window = { period1: number; period2: number };

async function fetchSeries(symbol: string, range: "1mo" | "2y" | Window): Promise<(Series & { name: string }) | null> {
  if (process.env.MARKET_DATA_FIXTURE === "1") return fixtureSeries(symbol, typeof range === "string" ? range : range.period2 - range.period1 > 90 * 86_400 ? "2y" : "1mo");
  const span = typeof range === "string" ? `range=${range}` : `period1=${range.period1}&period2=${range.period2}`;
  const path = `/v8/finance/chart/${encodeURIComponent(symbol)}?${span}&interval=1d`;
  for (const host of HOSTS) {
    try {
      const res = await fetch(host + path, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; F3HMemberHub/1.0)", Accept: "application/json" },
        next: { revalidate: typeof range === "string" ? REVALIDATE_SECONDS : 86_400 },
      });
      if (!res.ok) continue;
      const json = await res.json();
      const r = json?.chart?.result?.[0];
      if (!r) continue;
      const q = r.indicators?.quote?.[0] ?? {};
      const closes: number[] = [];
      const highs: number[] = [];
      const volumes: number[] = [];
      const timestamps: number[] = [];
      (r.timestamp ?? []).forEach((t: number, i: number) => {
        const c = q.close?.[i];
        if (typeof c !== "number") return; // skip holidays / gaps
        closes.push(c);
        highs.push(typeof q.high?.[i] === "number" ? q.high[i] : c);
        volumes.push(typeof q.volume?.[i] === "number" ? q.volume[i] : 0);
        timestamps.push(t);
      });
      if (closes.length === 0) continue;
      const price = typeof r.meta?.regularMarketPrice === "number" ? r.meta.regularMarketPrice : closes[closes.length - 1];
      const name = r.meta?.shortName ?? r.meta?.longName ?? symbol;
      return { closes, highs, volumes, timestamps, price, name };
    } catch {
      // try the next host
    }
  }
  return null;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

/** The sector's full official constituent list from niftyindices.com (cached a day), else the built-in list. */
export async function constituents(sector: Sector): Promise<string[]> {
  if (!sector.niftyCsv || process.env.MARKET_DATA_FIXTURE === "1") return sector.stocks;
  try {
    const res = await fetch(`https://www.niftyindices.com/IndexConstituent/${sector.niftyCsv}`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; F3HMemberHub/1.0)", Accept: "text/csv,*/*" },
      next: { revalidate: 86400 },
    });
    if (res.ok) {
      const symbols = parseConstituentCsv(await res.text());
      if (symbols.length >= 5) return symbols;
    }
  } catch {
    // fall back below
  }
  return sector.stocks;
}

/**
 * Every sector ranked on the same measure: the equal-weight average change of its index constituents
 * over the last completed Monday–Friday week. It re-ranks by itself every Friday at 8:00 PM IST;
 * prices during the week don't move it.
 */
export async function rankSectors(now: number = Date.now()): Promise<{ sectors: SectorPerf[]; week: WeekRange | null }> {
  // From three weeks before the ranked week to the Saturday after it (IST). This URL is first used at
  // Friday 8 PM IST, after that day's closing prices are final, so it can safely be cached for a day.
  const monday = lastCompletedWeekMonday(now);
  const window: Window = { period1: Math.floor((monday - 21 * 86_400_000) / 1000), period2: Math.floor((monday + 5 * 86_400_000) / 1000) };
  const memo = new Map<string, Promise<ReturnType<typeof completedWeekChange>>>();
  const weekOf = (sym: string) => {
    if (!memo.has(sym)) memo.set(sym, fetchSeries(`${sym}.NS`, window).then((x) => (x ? completedWeekChange(x.closes, x.timestamps, now) : null)));
    return memo.get(sym)!;
  };
  let week: WeekRange | null = null;
  const rows = await mapLimit(SECTORS, 3, async (s): Promise<SectorPerf | null> => {
    const symbols = await constituents(s);
    const changes = (await mapLimit(symbols, CONCURRENCY, weekOf)).filter((c): c is NonNullable<typeof c> => c !== null);
    if (changes.length === 0) return null;
    for (const c of changes) if (!week || c.to > week.to) week = { from: c.from, to: c.to };
    const avg = changes.reduce((a, c) => a + c.change, 0) / changes.length;
    return { id: s.id, name: s.name, weekChange: avg, stocks: changes.length };
  });
  return { sectors: rows.filter((r): r is SectorPerf => r !== null).sort((a, b) => b.weekChange - a.weekChange), week };
}

/** One stock's latest price, 52-week high, RSI(14), 20D and 100D EMA, volume surge and screen result. */
export async function stockRow(symbol: string): Promise<StockRow | null> {
  // A window ending at the next 15-minute mark: the URL changes every 15 minutes, so a stale cached
  // copy (e.g. one fetched during Friday's session) is never served after the Friday 8 PM switch.
  const step = REVALIDATE_SECONDS * 1000;
  const end = Math.ceil(Date.now() / step) * step;
  const s = await fetchSeries(`${symbol}.NS`, { period1: Math.floor((end - 730 * 86_400_000) / 1000), period2: Math.floor(end / 1000) });
  if (!s || s.closes.length < 6) return null;
  const price = s.price ?? s.closes[s.closes.length - 1];
  const yearAgo = Date.now() / 1000 - 365 * 86400;
  const high52 = Math.max(price, ...s.highs.filter((_, i) => s.timestamps[i] >= yearAgo));
  const rsi14 = rsi(s.closes, 14);
  const ema20 = ema(s.closes, 20);
  const ema100 = ema(s.closes, 100);
  const volRatio = volumeRatio(s.volumes);
  return {
    symbol,
    name: s.name,
    price,
    // Same window as the sector ranking; falls back to the last 5 sessions if that week is missing.
    weekChange: completedWeekChange(s.closes, s.timestamps)?.change ?? pctChange(s.closes, 5) ?? 0,
    high52,
    fromHigh: ((price - high52) / high52) * 100,
    rsi14,
    ema20,
    ema100,
    volume: s.volumes.at(-1) ?? null,
    volRatio,
    checks: screenChecks({ price, rsi14, ema20, ema100, volRatio }),
  };
}

/** Every stock in the sector with its indicators, best 1-week performers first. */
export async function sectorStocks(sector: Sector): Promise<StockRow[]> {
  const symbols = await constituents(sector);
  const rows = await mapLimit(symbols, CONCURRENCY, stockRow);
  return rows.filter((r): r is StockRow => r !== null).sort((a, b) => b.weekChange - a.weekChange);
}

// Deterministic fake prices for local development without internet (MARKET_DATA_FIXTURE=1).
function fixtureSeries(symbol: string, range: "1mo" | "2y") {
  let seed = [...symbol].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const n = range === "1mo" ? 22 : 500;
  const closes: number[] = [];
  const highs: number[] = [];
  const volumes: number[] = [];
  const timestamps: number[] = [];
  let p = 200 + rand() * 3000;
  const drift = (rand() - 0.42) * 0.006;
  const surge = rand() < 0.5 ? 1.4 + rand() * 2 : 0.6 + rand() * 0.6;
  const now = Math.floor(Date.now() / 1000);
  for (let i = 0; i < n; i++) {
    p *= 1 + drift + (rand() - 0.5) * 0.03;
    closes.push(p);
    highs.push(p * (1 + rand() * 0.01));
    volumes.push(Math.round(1e6 * (0.8 + rand() * 0.4) * (i === n - 1 ? surge : 1)));
    timestamps.push(now - (n - 1 - i) * 86400 * 1.45);
  }
  return { closes, highs, volumes, timestamps, price: p, name: symbol.replace(/\.NS$/, "") };
}

/** Latest price and previous close for one Yahoo ticker (e.g. "RELIANCE.NS" or "500325.BO"). */
export async function quote(ticker: string): Promise<{ price: number; prevClose: number | null; name: string } | null> {
  const s = await fetchSeries(ticker, "1mo");
  if (!s || s.price === null) return null;
  const prevClose = s.closes.length >= 2 ? s.closes[s.closes.length - 2] : null;
  return { price: s.price, prevClose, name: s.name };
}

/** Quotes for many tickers, fetched a few at a time. Missing ones are left out. */
export async function quotes(tickers: string[]): Promise<Map<string, { price: number; prevClose: number | null; name: string }>> {
  const unique = [...new Set(tickers)];
  const rows = await mapLimit(unique, CONCURRENCY, quote);
  const out = new Map<string, { price: number; prevClose: number | null; name: string }>();
  unique.forEach((t, i) => {
    const r = rows[i];
    if (r) out.set(t, r);
  });
  return out;
}
