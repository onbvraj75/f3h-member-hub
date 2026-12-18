// Entry rules shared by the form (browser) and the API (server).
import type { Entry, EntryType, Exchange } from "./engine";

export const ENTRY_TYPES: { value: EntryType; label: string; help: string }[] = [
  { value: "BUY", label: "Buy", help: "Shares you bought." },
  { value: "SELL", label: "Sell", help: "Shares you sold. Profit uses FIFO: your oldest shares count as sold first." },
  { value: "OPENING", label: "Opening balance", help: "Shares you already held: quantity and your average buy price, dated when you bought (or your start date)." },
  { value: "BONUS", label: "Bonus", help: "Free shares from the company, e.g. 1:1 means 1 new share for every 1 held." },
  { value: "SPLIT", label: "Split", help: "Face-value split, e.g. 5 for 1 means every 1 share became 5." },
];

export const EXCHANGES: Exchange[] = ["NSE", "BSE"];

export type EntryInput = {
  portfolio_id: string;
  exchange: Exchange;
  symbol: string;
  entry_type: EntryType;
  trade_date: string;
  qty: number | null;
  price: number | null;
  ratio_new: number | null;
  ratio_old: number | null;
  note: string | null;
};

/** Stock symbols as typed: "reliance", "NSE:TCS", "tcs.ns", "500325" (BSE code). */
export function normalizeTicker(raw: string): string {
  return raw.trim().toUpperCase().replace(/^(NSE|BSE):/, "").replace(/\.(NS|BO)$/, "");
}

export const tickerFor = (exchange: string, symbol: string) => `${symbol}.${exchange === "BSE" ? "BO" : "NS"}`;

const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));

/** Checks and cleans one entry from the form. Returns the clean entry or an error message. */
export function parseEntryInput(body: Record<string, unknown>, today: string): EntryInput | string {
  const entry_type = String(body.entry_type ?? "") as EntryType;
  if (!ENTRY_TYPES.some((t) => t.value === entry_type)) return "Pick an entry type.";
  const exchange = String(body.exchange ?? "NSE") as Exchange;
  if (!EXCHANGES.includes(exchange)) return "Exchange must be NSE or BSE.";
  const symbol = normalizeTicker(String(body.symbol ?? ""));
  if (!/^[A-Z0-9][A-Z0-9&-]{0,19}$/.test(symbol)) return "Enter a valid stock symbol, e.g. RELIANCE (or a BSE code like 500325).";
  const portfolio_id = String(body.portfolio_id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(portfolio_id)) return "Pick a portfolio.";
  const trade_date = String(body.trade_date ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trade_date) || Number.isNaN(Date.parse(trade_date))) return "Enter a valid date.";
  if (trade_date > today) return "The date can't be in the future.";
  if (trade_date < "1990-01-01") return "The date is too far in the past.";
  const note = String(body.note ?? "").trim().slice(0, 500) || null;

  if (entry_type === "BONUS" || entry_type === "SPLIT") {
    const ratio_new = num(body.ratio_new);
    const ratio_old = num(body.ratio_old);
    const ok = (n: number | null) => n !== null && Number.isInteger(n) && n > 0 && n <= 1000;
    if (!ok(ratio_new) || !ok(ratio_old)) return "Enter the ratio as two whole numbers, e.g. 1 and 1.";
    if (entry_type === "SPLIT" && ratio_new! <= ratio_old!) return "A split gives you more shares, so the first number must be bigger.";
    return { portfolio_id, exchange, symbol, entry_type, trade_date, qty: null, price: null, ratio_new, ratio_old, note };
  }
  const qty = num(body.qty);
  const price = num(body.price);
  if (qty === null || !(qty > 0) || qty > 1e9) return "Enter a quantity above zero.";
  if (Math.round(qty * 1e4) !== qty * 1e4) return "Quantity can have at most 4 decimals.";
  if (price === null || !(price > 0) || price > 1e8) return "Enter a price above zero.";
  return { portfolio_id, exchange, symbol, entry_type, trade_date, qty, price: Math.round(price * 1e4) / 1e4, ratio_new: null, ratio_old: null, note };
}

/** Postgres returns numerics as strings; turn a row into an Entry. */
export function toEntry(row: Record<string, unknown>): Entry {
  return {
    id: String(row.id),
    portfolio_id: String(row.portfolio_id),
    exchange: row.exchange as Exchange,
    symbol: String(row.symbol),
    entry_type: row.entry_type as EntryType,
    trade_date: String(row.trade_date),
    qty: num(row.qty),
    price: num(row.price),
    ratio_new: num(row.ratio_new),
    ratio_old: num(row.ratio_old),
    note: (row.note as string | null) ?? null,
    created_at: String(row.created_at),
  };
}

export const ENTRY_COLUMNS = "id, portfolio_id, exchange, symbol, entry_type, trade_date, qty, price, ratio_new, ratio_old, note, created_at";
