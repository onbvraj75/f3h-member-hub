import { ema, pctChange, rsi } from "./indicators";
import { SECTORS, type Sector } from "./sectors";

// Free end-of-day data from Yahoo Finance's chart endpoint (no API key). Prices are delayed ~15 min.
// Responses are cached by Next.js for 15 minutes, so a busy page makes few upstream calls.

const REVALIDATE_SECONDS = 900;
const HOSTS = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];

export type Series = { closes: number[]; highs: number[]; timestamps: number[]; price: number | null };

export type SectorPerf = { id: string; name: string; weekChange: number; last: number | null };

export type StockRow = {
  symbol: string;
  name: string;
  price: number;
  weekChange: number;
  high52: number;
  fromHigh: number; // % below the 52-week high (0 or negative)
  rsi14: number | null;
  ema20: number | null;
  ema100: number | null;
};

async function fetchSeries(symbol: string, range: "1mo" | "2y"): Promise<(Series & { name: string }) | null> {
  if (process.env.MARKET_DATA_FIXTURE === "1") return fixtureSeries(symbol, range);
  const path = `/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d`;
  for (const host of HOSTS) {
    try {
      const res = await fetch(host + path, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; F3HMemberHub/1.0)", Accept: "application/json" },
        next: { revalidate: REVALIDATE_SECONDS },
      });
      if (!res.ok) continue;
      const json = await res.json();
      const r = json?.chart?.result?.[0];
      if (!r) continue;
      const q = r.indicators?.quote?.[0] ?? {};
      const closes: number[] = [];
      const highs: number[] = [];
      const timestamps: number[] = [];
      (r.timestamp ?? []).forEach((t: number, i: number) => {
        const c = q.close?.[i];
        if (typeof c !== "number") return; // skip holidays / gaps
        closes.push(c);
        highs.push(typeof q.high?.[i] === "number" ? q.high[i] : c);
        timestamps.push(t);
      });
      if (closes.length === 0) continue;
      const price = typeof r.meta?.regularMarketPrice === "number" ? r.meta.regularMarketPrice : closes[closes.length - 1];
      const name = r.meta?.shortName ?? r.meta?.longName ?? symbol;
      return { closes, highs, timestamps, price, name };
    } catch {
      // try the next host
    }
  }
  return null;
}

/** All sectors ranked by their index's change over the last 5 trading sessions, best first. */
export async function rankSectors(): Promise<SectorPerf[]> {
  const rows = await Promise.all(
    SECTORS.map(async (s) => {
      const series = await fetchSeries(s.index, "1mo");
      const weekChange = series ? pctChange(series.closes, 5) : null;
      return weekChange === null ? null : { id: s.id, name: s.name, weekChange, last: series!.price };
    }),
  );
  return rows.filter((r): r is SectorPerf => r !== null).sort((a, b) => b.weekChange - a.weekChange);
}

/** One stock's latest price, 52-week high, RSI(14), 20D and 100D EMA. */
export async function stockRow(symbol: string): Promise<StockRow | null> {
  const s = await fetchSeries(`${symbol}.NS`, "2y");
  if (!s || s.closes.length < 6) return null;
  const price = s.price ?? s.closes[s.closes.length - 1];
  const yearAgo = Date.now() / 1000 - 365 * 86400;
  const high52 = Math.max(price, ...s.highs.filter((_, i) => s.timestamps[i] >= yearAgo));
  return {
    symbol,
    name: s.name,
    price,
    weekChange: pctChange(s.closes, 5) ?? 0,
    high52,
    fromHigh: ((price - high52) / high52) * 100,
    rsi14: rsi(s.closes, 14),
    ema20: ema(s.closes, 20),
    ema100: ema(s.closes, 100),
  };
}

/** The 5 best performing stocks of the week inside a sector. */
export async function topStocks(sector: Sector, n = 5): Promise<StockRow[]> {
  const rows = await Promise.all(sector.stocks.map(stockRow));
  return rows
    .filter((r): r is StockRow => r !== null)
    .sort((a, b) => b.weekChange - a.weekChange)
    .slice(0, n);
}

// Deterministic fake prices for local development without internet (MARKET_DATA_FIXTURE=1).
function fixtureSeries(symbol: string, range: "1mo" | "2y") {
  let seed = [...symbol].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const n = range === "1mo" ? 22 : 500;
  const closes: number[] = [];
  const highs: number[] = [];
  const timestamps: number[] = [];
  let p = 200 + rand() * 3000;
  const drift = (rand() - 0.45) * 0.004;
  const now = Math.floor(Date.now() / 1000);
  for (let i = 0; i < n; i++) {
    p *= 1 + drift + (rand() - 0.5) * 0.03;
    closes.push(p);
    highs.push(p * (1 + rand() * 0.01));
    timestamps.push(now - (n - 1 - i) * 86400 * 1.45);
  }
  return { closes, highs, timestamps, price: p, name: symbol.replace(/\.NS$/, "") };
}
