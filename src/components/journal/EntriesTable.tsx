"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { toast } from "sonner";
import { Loader2, Pencil, Search, Trash2 } from "lucide-react";
import type { Entry, EntryType } from "@/lib/journal/engine";
import { dateIN, inr, qty } from "@/lib/journal/format";

const BADGE: Record<EntryType, string> = {
  BUY: "bg-emerald-50 text-emerald-700",
  SELL: "bg-rose-50 text-rose-700",
  OPENING: "bg-navy-900/5 text-navy-800",
  BONUS: "bg-gold-100 text-gold-700",
  SPLIT: "bg-sky-50 text-sky-700",
};
const LABEL: Record<EntryType, string> = { BUY: "Buy", SELL: "Sell", OPENING: "Opening", BONUS: "Bonus", SPLIT: "Split" };

export function describe(e: Entry) {
  if (e.entry_type === "BONUS") return `${e.ratio_new}:${e.ratio_old} (${e.ratio_new} free for every ${e.ratio_old} held)`;
  if (e.entry_type === "SPLIT") return `${e.ratio_new} for ${e.ratio_old}`;
  return `${qty(e.qty)} @ ${inr(e.price, 2)}`;
}

export function EntriesTable({
  entries, portfolioNames, selected, showSearch = true,
}: { entries: Entry[]; portfolioNames: Record<string, string>; selected: string; showSearch?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [type, setType] = useState<EntryType | "">("");
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const multi = Object.keys(portfolioNames).length > 1 && selected === "all";

  const list = useMemo(() => {
    const needle = q.trim().toUpperCase();
    return [...entries]
      .filter((e) => (!needle || e.symbol.includes(needle)) && (!type || e.entry_type === type))
      .sort((a, b) => b.trade_date.localeCompare(a.trade_date) || b.created_at.localeCompare(a.created_at));
  }, [entries, q, type]);

  async function remove(id: string) {
    setBusy(id);
    try {
      const res = await fetch(`/api/journal/entries?id=${id}`, { method: "DELETE" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(body.error ?? "Couldn't delete the entry.");
      toast.success("Entry deleted.");
      setConfirm(null);
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  const sel = selected !== "all" ? `?p=${selected}` : "";
  return (
    <section className="card overflow-hidden">
      {showSearch && (
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
          <label className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-3 text-slate-400" />
            <input className="input pl-9" placeholder="Search by stock symbol" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <select className="input sm:w-48" value={type} onChange={(e) => setType(e.target.value as EntryType | "")}>
            <option value="">All entry types</option>
            {(Object.keys(LABEL) as EntryType[]).map((t) => <option key={t} value={t}>{LABEL[t]}</option>)}
          </select>
        </div>
      )}
      {list.length === 0 ? (
        <p className="p-6 text-sm text-slate-500">{entries.length ? "No entries match." : "No entries yet."}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="bg-slate-50">
              <tr>
                <th className="th">Date</th>
                <th className="th">Type</th>
                <th className="th">Stock</th>
                <th className="th">Details</th>
                <th className="th text-right">Amount</th>
                {multi && <th className="th">Portfolio</th>}
                <th className="th">Note</th>
                <th className="th" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((e) => (
                <tr key={e.id} className="align-top">
                  <td className="td whitespace-nowrap">{dateIN(e.trade_date)}</td>
                  <td className="td"><span className={clsx("pill", BADGE[e.entry_type])}>{LABEL[e.entry_type]}</span></td>
                  <td className="td">
                    <Link href={`/journal/stock/${encodeURIComponent(`${e.exchange}:${e.symbol}`)}${sel}`} className="font-semibold text-navy-900 hover:underline">{e.symbol}</Link>
                    <div className="text-xs text-slate-400">{e.exchange}</div>
                  </td>
                  <td className="td tabular-nums">{describe(e)}</td>
                  <td className="td text-right tabular-nums">{e.qty && e.price ? inr(e.qty * e.price) : "—"}</td>
                  {multi && <td className="td text-xs">{portfolioNames[e.portfolio_id]}</td>}
                  <td className="td max-w-[220px] text-xs text-slate-500"><span className="line-clamp-2">{e.note}</span></td>
                  <td className="td whitespace-nowrap text-right">
                    {confirm === e.id ? (
                      <span className="inline-flex items-center gap-2">
                        <button className="btn-danger px-3 py-1.5 text-xs" disabled={busy === e.id} onClick={() => remove(e.id)}>
                          {busy === e.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Delete
                        </button>
                        <button className="text-xs text-slate-500 underline" onClick={() => setConfirm(null)}>Cancel</button>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Link href={`/journal/entries/${e.id}${sel}`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" title="Edit"><Pencil size={15} /></Link>
                        <button className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600" title="Delete" onClick={() => setConfirm(e.id)}><Trash2 size={15} /></button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
