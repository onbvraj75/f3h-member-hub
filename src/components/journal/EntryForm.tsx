"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { buildPosition, JournalError, type Entry, type EntryType, type Exchange } from "@/lib/journal/engine";
import { ENTRY_TYPES, EXCHANGES, normalizeTicker, parseEntryInput } from "@/lib/journal/shared";
import { inr, qty as fmtQty, signedInr, todayIST, tone } from "@/lib/journal/format";
import type { Portfolio } from "@/lib/journal/load";

type Values = {
  portfolio_id: string;
  exchange: Exchange;
  symbol: string;
  entry_type: EntryType;
  trade_date: string;
  qty: string;
  price: string;
  ratio_new: string;
  ratio_old: string;
  note: string;
};

export function EntryForm({
  portfolios, entries, initial, entryId, backHref,
}: { portfolios: Portfolio[]; entries: Entry[]; initial: Partial<Values>; entryId?: string; backHref: string }) {
  const router = useRouter();
  const [v, setV] = useState<Values>({
    portfolio_id: portfolios[0]?.id ?? "",
    exchange: "NSE",
    symbol: "",
    entry_type: "BUY",
    trade_date: todayIST(),
    qty: "",
    price: "",
    ratio_new: "1",
    ratio_old: "1",
    note: "",
    ...initial,
  });
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof Values>(k: K, val: Values[K]) => setV((x) => ({ ...x, [k]: val }));
  const isRatio = v.entry_type === "BONUS" || v.entry_type === "SPLIT";
  const help = ENTRY_TYPES.find((t) => t.value === v.entry_type)?.help;
  const symbol = normalizeTicker(v.symbol);

  // Symbols this member already logged, for quick picking.
  const known = useMemo(() => [...new Set(entries.map((e) => e.symbol))].sort(), [entries]);

  // Live preview: replay this stock's entries with the new one.
  const preview = useMemo(() => {
    const parsed = parseEntryInput({ ...v }, "9999-12-31");
    if (typeof parsed === "string") return null;
    const same = entries.filter((e) => e.portfolio_id === parsed.portfolio_id && e.exchange === parsed.exchange && e.symbol === parsed.symbol && e.id !== entryId);
    const draft: Entry = { ...parsed, id: entryId ?? "draft", created_at: entries.find((e) => e.id === entryId)?.created_at ?? new Date().toISOString() };
    try {
      const before = same.length ? buildPosition(same) : null;
      const after = buildPosition([...same, draft]);
      const sold = after.sells.find((s) => s.entryId === draft.id);
      return { ok: true as const, before, after, sold };
    } catch (e) {
      return { ok: false as const, message: e instanceof JournalError ? e.message : "Check the values." };
    }
  }, [v, entries, entryId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = {
      ...v,
      symbol,
      qty: isRatio ? null : v.qty,
      price: isRatio ? null : v.price,
      ratio_new: isRatio ? v.ratio_new : null,
      ratio_old: isRatio ? v.ratio_old : null,
    };
    const parsed = parseEntryInput(body, todayIST());
    if (typeof parsed === "string") return toast.error(parsed);
    if (preview && !preview.ok) return toast.error(preview.message);
    setSaving(true);
    try {
      const res = await fetch(`/api/journal/entries${entryId ? `?id=${entryId}` : ""}`, {
        method: entryId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(out.error ?? "Couldn't save the entry.");
      toast.success(entryId ? "Entry updated." : `${ENTRY_TYPES.find((t) => t.value === parsed.entry_type)?.label} of ${parsed.symbol} saved.`);
      router.push(backHref);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-3">
      <div className="card space-y-5 p-6 lg:col-span-2">
        <div>
          <span className="label">Entry type</span>
          <div className="flex flex-wrap gap-2">
            {ENTRY_TYPES.map((t) => (
              <button
                type="button"
                key={t.value}
                onClick={() => set("entry_type", t.value)}
                className={clsx(
                  "rounded-xl border px-4 py-2 text-sm font-semibold transition",
                  v.entry_type === t.value
                    ? t.value === "SELL" ? "border-rose-500 bg-rose-50 text-rose-700" : t.value === "BUY" ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-navy-900 bg-navy-900 text-white"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          {help && <p className="mt-2 text-xs text-slate-500">{help}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="symbol">Stock symbol</label>
            <input id="symbol" className="input uppercase" list="known-symbols" placeholder="e.g. RELIANCE" value={v.symbol} maxLength={24} required onChange={(e) => set("symbol", e.target.value)} />
            <datalist id="known-symbols">{known.map((s) => <option key={s} value={s} />)}</datalist>
            <p className="mt-1 text-xs text-slate-400">NSE trading symbol, or for BSE the symbol or 6-digit code.</p>
          </div>
          <div>
            <label className="label" htmlFor="exchange">Exchange</label>
            <select id="exchange" className="input" value={v.exchange} onChange={(e) => set("exchange", e.target.value as Exchange)}>
              {EXCHANGES.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="date">{v.entry_type === "OPENING" ? "Bought on (or start date)" : isRatio ? "Ex-date" : "Trade date"}</label>
            <input id="date" type="date" className="input" value={v.trade_date} max={todayIST()} required onChange={(e) => set("trade_date", e.target.value)} />
          </div>
          {isRatio ? (
            <div className="sm:col-span-2">
              <span className="label">{v.entry_type === "BONUS" ? "Bonus ratio (new : held)" : "Split (shares after : before)"}</span>
              <div className="flex items-center gap-2">
                <input aria-label="First number" type="number" min={1} max={1000} step={1} className="input" value={v.ratio_new} required onChange={(e) => set("ratio_new", e.target.value)} />
                <span className="font-bold text-slate-400">:</span>
                <input aria-label="Second number" type="number" min={1} max={1000} step={1} className="input" value={v.ratio_old} required onChange={(e) => set("ratio_old", e.target.value)} />
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="label" htmlFor="qty">Quantity</label>
                <input id="qty" type="number" inputMode="decimal" min={0} step="any" className="input" value={v.qty} required onChange={(e) => set("qty", e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="price">{v.entry_type === "OPENING" ? "Average price ₹" : "Price per share ₹"}</label>
                <input id="price" type="number" inputMode="decimal" min={0} step="any" className="input" value={v.price} required onChange={(e) => set("price", e.target.value)} />
              </div>
            </>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {portfolios.length > 1 && (
            <div>
              <label className="label" htmlFor="pf">Portfolio</label>
              <select id="pf" className="input" value={v.portfolio_id} onChange={(e) => set("portfolio_id", e.target.value)}>
                {portfolios.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          )}
          <div className={portfolios.length > 1 ? "sm:col-span-2" : "sm:col-span-3"}>
            <label className="label" htmlFor="note">Note (optional)</label>
            <input id="note" className="input" maxLength={500} placeholder="Why did you take this trade?" value={v.note} onChange={(e) => set("note", e.target.value)} />
          </div>
        </div>
      </div>

      <aside className="card flex flex-col p-6">
        <h2 className="font-bold text-navy-900">Preview</h2>
        <div className="mt-4 flex-1 space-y-3 text-sm">
          {!preview ? (
            <p className="text-slate-500">Fill in the stock and numbers to see the result.</p>
          ) : !preview.ok ? (
            <p className="rounded-xl bg-rose-50 p-3 text-rose-700">{preview.message}</p>
          ) : (
            <>
              {!isRatio && Number(v.qty) > 0 && Number(v.price) > 0 && (
                <Row label="Trade value" value={inr(Number(v.qty) * Number(v.price), 2)} />
              )}
              {preview.sold && (
                <Row label="Profit on this sell (FIFO)" value={<span className={clsx("font-bold", tone(preview.sold.pnl))}>{signedInr(preview.sold.pnl, 2)}</span>} />
              )}
              <Row label={`${symbol} held`} value={`${fmtQty(preview.before?.qty ?? 0)} → ${fmtQty(preview.after.qty)}`} />
              <Row label="Average cost" value={`${inr(preview.before?.avgCost ?? 0, 2)} → ${inr(preview.after.avgCost, 2)}`} />
            </>
          )}
        </div>
        <div className="mt-6 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => router.push(backHref)}>Cancel</button>
          <button className="btn-primary flex-1" disabled={saving || (preview !== null && !preview.ok)}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} {entryId ? "Update" : "Save"}
          </button>
        </div>
      </aside>
    </form>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
      <span className="text-slate-500">{label}</span>
      <span className="tabular-nums font-semibold text-navy-900">{value}</span>
    </div>
  );
}
