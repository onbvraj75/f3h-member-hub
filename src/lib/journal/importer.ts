// Reads broker trade files (Zerodha, Groww, ICICI Direct or any similar export) into journal trades.
// Pure functions: the browser reads the file into rows, these turn rows into trades.
// Brokers change their exports now and then, so columns are found by name, not position.

import type { Entry } from "./engine";

export type Broker = "zerodha" | "groww" | "icici" | "other";

export const BROKERS: { id: Broker; name: string; howTo: string[] }[] = [
  {
    id: "zerodha",
    name: "Zerodha",
    howTo: [
      "Open Console (console.zerodha.com) → Reports → Tradebook.",
      "Choose segment Equity, pick the date range, and click View.",
      "Download as CSV or XLSX. One download covers up to a year, so repeat for older years.",
    ],
  },
  {
    id: "groww",
    name: "Groww",
    howTo: [
      "On the Groww website, open your profile → Reports.",
      "Download the Stocks order history (or trade history) report for your date range.",
      "Upload the Excel file as it is. Header rows above the table are fine.",
    ],
  },
  {
    id: "icici",
    name: "ICICI Direct",
    howTo: [
      "Log in to ICICI Direct → Portfolio → Other Statements → Equity Transaction Statement (or Trade Book).",
      "Set the date range to cover your trades and download as CSV.",
      "ICICI uses its own stock codes (like RELIND). The ISIN column lets us match them to NSE symbols; anything unmatched you can fix before saving.",
    ],
  },
  { id: "other", name: "Other broker", howTo: ["Any CSV or Excel trade list with date, buy/sell, stock, quantity and price columns."] },
];

export type ParsedTrade = {
  line: number; // row number in the file (1-based), for messages
  date: string; // YYYY-MM-DD
  side: "BUY" | "SELL";
  qty: number;
  price: number;
  exchange: "NSE" | "BSE";
  rawSymbol: string; // as in the file (may be a broker code or company name)
  isin: string | null;
  name: string | null;
};

export type ParseResult = {
  broker: Broker;
  trades: ParsedTrade[];
  skipped: { line: number; reason: string }[];
};

type Field = "symbol" | "name" | "isin" | "date" | "side" | "qty" | "price" | "value" | "exchange" | "segment" | "status";

// Header names seen in broker exports, normalised (lower case, letters and digits only).
const SYNONYMS: Record<Field, string[]> = {
  symbol: ["symbol", "tradingsymbol", "stocksymbol", "scripcode", "scrip", "stockcode", "stock", "instrument", "securitycode", "ticker", "nsesymbol"],
  name: ["stockname", "companyname", "name", "securityname", "scripname", "company", "security"],
  isin: ["isin", "isincode", "isinno", "isinnumber"],
  date: ["tradedate", "orderexecutiontime", "executiondateandtime", "executiondate", "transactiondate", "date", "tradedatetime", "datetime", "orderdate", "time"],
  side: ["tradetype", "type", "buysell", "action", "transactiontype", "side", "transtype", "bs", "trnstype", "buyorsell"],
  qty: ["quantity", "qty", "tradeqty", "tradequantity", "noofshares", "shares", "executedqty", "filledqty"],
  price: ["price", "tradeprice", "averageprice", "avgprice", "rate", "pricepershare", "executionprice", "tradedprice", "netrate", "avgtradedprice"],
  value: ["value", "tradevalue", "amount", "totalvalue", "netamount", "grossamount", "transactionvalue"],
  exchange: ["exchange", "exch", "exchangename", "exchangecode"],
  segment: ["segment", "series", "product", "instrumenttype", "assetclass"],
  status: ["orderstatus", "status"],
};

const norm = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

function matchHeader(cells: unknown[]): Partial<Record<Field, number>> {
  const keys = cells.map(norm);
  const map: Partial<Record<Field, number>> = {};
  // Exact matches first, in synonym priority order, so "Stock Name" doesn't steal "Stock Symbol".
  for (const field of Object.keys(SYNONYMS) as Field[]) {
    for (const syn of SYNONYMS[field]) {
      const i = keys.findIndex((k, idx) => k === syn && !Object.values(map).includes(idx));
      if (i >= 0) {
        map[field] = i;
        break;
      }
    }
  }
  return map;
}

function detectBroker(header: unknown[], hint?: Broker): Broker {
  if (hint && hint !== "other") return hint;
  const keys = header.map(norm);
  if (keys.includes("tradeid") && keys.includes("tradetype")) return "zerodha";
  if (keys.includes("executiondateandtime") || keys.includes("stockname")) return "groww";
  if (keys.includes("stocksymbol") || keys.includes("action") || keys.includes("scripcode")) return "icici";
  return hint ?? "other";
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n: number) => String(n).padStart(2, "0");
function ymd(y: number, m: number, d: number): string | null {
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1) return null;
  if (d > new Date(Date.UTC(y, m, 0)).getUTCDate()) return null; // e.g. 31 Feb
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Dates as brokers write them: 2025-01-13, 13-01-2025, 13/01/2025, 13-Jan-2025, "13 Jan 2025, 10:15 AM", Excel dates. */
export function parseDate(v: unknown): string | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    // Excel dates come in as UTC midnight (date) or a local time; add IST so a late-evening UTC time lands on the right day.
    const ist = new Date(v.getTime() + 5.5 * 3600 * 1000);
    return ymd(ist.getUTCFullYear(), ist.getUTCMonth() + 1, ist.getUTCDate());
  }
  if (typeof v === "number" && v > 20000 && v < 80000) {
    const d = new Date(Math.round((v - 25569) * 86400 * 1000)); // Excel serial day
    return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  const s = String(v ?? "").trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return ymd(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})/.exec(s);
  if (m) return ymd(+m[3], +m[2], +m[1]); // Indian order: day first
  m = /^(\d{1,2})[-/ ]([A-Za-z]{3})[A-Za-z]*[-/ ,]+(\d{2,4})/.exec(s);
  if (m && MONTHS[m[2].toLowerCase()]) return ymd(m[3].length === 2 ? 2000 + +m[3] : +m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  m = /^([A-Za-z]{3})[A-Za-z]*[ -](\d{1,2}),?[ -](\d{4})/.exec(s);
  if (m && MONTHS[m[1].toLowerCase()]) return ymd(+m[3], MONTHS[m[1].toLowerCase()], +m[2]);
  return null;
}

function toNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v ?? "").replace(/[₹,\s]/g, "").replace(/^\((.*)\)$/, "-$1");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function toSide(v: unknown): "BUY" | "SELL" | null {
  const s = norm(v);
  if (/^(b|buy|bought|purchase|p)/.test(s)) return "BUY";
  if (/^(s|sell|sold|sale)/.test(s)) return "SELL";
  return null;
}

/** "RELIANCE-EQ" → "RELIANCE"; "NSE:TCS" → "TCS". */
export function cleanSymbol(raw: string): string {
  return raw.trim().toUpperCase().replace(/^(NSE|BSE)[:_ ]/, "").replace(/\.(NS|BO)$/, "").replace(/-(EQ|BE|BZ|SM|ST|E1)$/, "").trim();
}

const NON_EQUITY = /^(fo|fno|nfo|bfo|cds|mcx|com|commodity|currency|derivatives?|futures?|options?|mf|mutualfund|nrml)$/;
const BAD_STATUS = /(reject|cancel|fail|pending|open|expired)/;

/** Turns a sheet (rows of cells) into trades. Rows that aren't equity buys/sells are listed as skipped. */
export function parseTradeRows(rows: unknown[][], hint?: Broker): ParseResult | string {
  let headerAt = -1;
  let cols: Partial<Record<Field, number>> = {};
  for (let i = 0; i < Math.min(rows.length, 60); i++) {
    const m = matchHeader(rows[i] ?? []);
    if (m.qty !== undefined && m.side !== undefined && m.date !== undefined && (m.symbol !== undefined || m.isin !== undefined || m.name !== undefined)) {
      headerAt = i;
      cols = m;
      break;
    }
  }
  if (headerAt < 0) {
    return "Couldn't find the trade table in this file. It needs columns for date, buy/sell, stock, quantity and price. Make sure it's the tradebook / trade history export.";
  }
  if (cols.price === undefined && cols.value === undefined) return "The file has no price or trade value column.";

  const broker = detectBroker(rows[headerAt], hint);
  const trades: ParsedTrade[] = [];
  const skipped: { line: number; reason: string }[] = [];
  const cell = (r: unknown[], f: Field) => (cols[f] === undefined ? undefined : r[cols[f]!]);

  for (let i = headerAt + 1; i < rows.length; i++) {
    const r = rows[i] ?? [];
    const line = i + 1;
    if (r.every((c) => c === null || c === undefined || String(c).trim() === "")) continue;
    const segment = norm(cell(r, "segment"));
    if (segment && NON_EQUITY.test(segment)) {
      skipped.push({ line, reason: "Not an equity delivery trade (F&O, currency or similar)." });
      continue;
    }
    const status = norm(cell(r, "status"));
    if (status && BAD_STATUS.test(status)) {
      skipped.push({ line, reason: `Order ${String(cell(r, "status")).toLowerCase()}, not executed.` });
      continue;
    }
    const side = toSide(cell(r, "side"));
    const date = parseDate(cell(r, "date"));
    const qty = toNumber(cell(r, "qty"));
    let price = toNumber(cell(r, "price"));
    const value = toNumber(cell(r, "value"));
    if ((price === null || price <= 0) && value && qty) price = Math.abs(value) / Math.abs(qty);
    const rawSymbol = String(cell(r, "symbol") ?? "").trim();
    const isinRaw = String(cell(r, "isin") ?? "").trim().toUpperCase();
    const isin = /^IN[A-Z0-9]{10}$/.test(isinRaw) ? isinRaw : null;
    const name = String(cell(r, "name") ?? "").trim() || null;
    const exchange = /bse/i.test(String(cell(r, "exchange") ?? "")) ? "BSE" : "NSE";

    // Footer lines ("Total", disclaimers) have no side or quantity: skip them quietly.
    if (!side && qty === null) continue;
    if (!side) { skipped.push({ line, reason: "Buy/sell not recognised." }); continue; }
    if (!date) { skipped.push({ line, reason: "Date not recognised." }); continue; }
    if (qty === null || qty === 0) { skipped.push({ line, reason: "Quantity missing." }); continue; }
    if (price === null || price <= 0) { skipped.push({ line, reason: "Price missing." }); continue; }
    if (!rawSymbol && !isin && !name) { skipped.push({ line, reason: "Stock missing." }); continue; }

    trades.push({ line, date, side, qty: Math.abs(qty), price, exchange, rawSymbol: rawSymbol ? cleanSymbol(rawSymbol) : "", isin, name });
  }
  return { broker, trades, skipped };
}

// ---------- After symbols are resolved ----------

export type ImportRow = {
  id: string; // stable key for the review table
  lines: number[];
  date: string;
  side: "BUY" | "SELL";
  qty: number;
  price: number; // weighted average when fills are combined
  exchange: "NSE" | "BSE";
  rawSymbol: string;
  isin: string | null;
  name: string | null;
  symbol: string; // resolved NSE/BSE symbol ("" until known)
  duplicate: boolean; // already in the journal
};

export const tradeKey = (t: Pick<ParsedTrade, "rawSymbol" | "isin" | "name" | "exchange">) =>
  t.isin ?? `${t.exchange}:${t.rawSymbol || t.name || ""}`;

/** One row per stock, day and side: part-fills of an order become one trade at the average price. */
export function combineFills(trades: ParsedTrade[], combine = true): ImportRow[] {
  const out = new Map<string, ImportRow>();
  trades.forEach((t, i) => {
    const k = combine ? `${tradeKey(t)}|${t.date}|${t.side}` : `line${t.line}-${i}`;
    const row = out.get(k);
    if (!row) {
      out.set(k, { id: k, lines: [t.line], date: t.date, side: t.side, qty: t.qty, price: t.price, exchange: t.exchange, rawSymbol: t.rawSymbol, isin: t.isin, name: t.name, symbol: "", duplicate: false });
      return;
    }
    const total = row.qty * row.price + t.qty * t.price;
    row.qty = Math.round((row.qty + t.qty) * 1e4) / 1e4;
    row.price = total / row.qty;
    row.lines.push(t.line);
  });
  return [...out.values()].map((r) => ({ ...r, price: Math.round(r.price * 1e4) / 1e4 })).sort((a, b) => a.date.localeCompare(b.date) || (a.side === b.side ? 0 : a.side === "BUY" ? -1 : 1));
}

/** Flags rows that match an existing entry in the same portfolio (same day, stock, side and quantity). */
export function markDuplicates(rows: ImportRow[], existing: Entry[], portfolioId: string): ImportRow[] {
  const seen = new Set(
    existing
      .filter((e) => e.portfolio_id === portfolioId && (e.entry_type === "BUY" || e.entry_type === "SELL"))
      .map((e) => `${e.exchange}:${e.symbol}|${e.trade_date}|${e.entry_type}|${Number(e.qty)}`),
  );
  return rows.map((r) => ({ ...r, duplicate: !!r.symbol && seen.has(`${r.exchange}:${r.symbol}|${r.date}|${r.side}|${r.qty}`) }));
}
