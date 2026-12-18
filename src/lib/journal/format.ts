// Display helpers for the journal (Indian number format).

export const inr = (n: number | null | undefined, digits = 0) =>
  n === null || n === undefined || Number.isNaN(n)
    ? "—"
    : (n < 0 ? "−₹" : "₹") + Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const signedInr = (n: number | null | undefined, digits = 0) =>
  n === null || n === undefined ? "—" : (n > 0 ? "+" : "") + inr(n, digits);

export const pct = (n: number | null | undefined) =>
  n === null || n === undefined || Number.isNaN(n) ? "—" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}%`;

export const qty = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : n.toLocaleString("en-IN", { maximumFractionDigits: 4 });

export const tone = (n: number | null | undefined) =>
  n === null || n === undefined || Math.abs(n) < 0.005 ? "text-slate-600" : n > 0 ? "text-emerald-600" : "text-rose-600";

export const dateIN = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const todayIST = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
