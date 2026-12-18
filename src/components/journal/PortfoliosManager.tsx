"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2, Pencil, Plus, Trash2, Trophy, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { pct } from "@/lib/journal/format";
import type { Portfolio } from "@/lib/journal/load";

type Props = {
  portfolios: Portfolio[];
  counts: Record<string, number>;
  sharing: { optedIn: boolean; returnPct: number | null; updatedAt: string | null };
};

export function PortfoliosManager({ portfolios, counts, sharing }: Props) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [optedIn, setOptedIn] = useState(sharing.optedIn);

  async function run(fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string) {
    setBusy(true);
    try {
      const { error } = await fn();
      if (error) {
        toast.error(error.message.includes("unique") || error.message.includes("duplicate") ? "You already have a portfolio with that name." : error.message);
        return false;
      }
      toast.success(ok);
      router.refresh();
      return true;
    } finally {
      setBusy(false);
    }
  }

  const supabase = createClient();

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (await run(() => supabase.from("journal_portfolios").insert({ name: n }), `Portfolio "${n}" added.`)) setName("");
  }

  async function rename(id: string) {
    const n = editName.trim();
    if (!n) return;
    if (await run(() => supabase.from("journal_portfolios").update({ name: n }).eq("id", id), "Renamed.")) setEditing(null);
  }

  async function remove(p: Portfolio) {
    if (typed.trim() !== p.name) return toast.error(`Type ${p.name} to confirm.`);
    if (await run(() => supabase.from("journal_portfolios").delete().eq("id", p.id), `Deleted "${p.name}" and its entries.`)) {
      setDeleting(null);
      setTyped("");
    }
  }

  async function toggleSharing(next: boolean) {
    const ok = await run(
      () => supabase.from("journal_returns").upsert({ opted_in: next, ...(next ? {} : { return_pct: null }), updated_at: new Date().toISOString() }),
      next ? "Your % return will show on the Leaderboard after you next open your journal." : "Your return is no longer shared.",
    );
    if (ok) setOptedIn(next);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <section className="card lg:col-span-3">
        <h2 className="border-b border-slate-100 px-5 py-4 font-bold text-navy-900">Your portfolios</h2>
        <ul className="divide-y divide-slate-100">
          {portfolios.map((p) => (
            <li key={p.id} className="px-5 py-4">
              {editing === p.id ? (
                <div className="flex gap-2">
                  <input className="input" value={editName} maxLength={60} onChange={(e) => setEditName(e.target.value)} autoFocus />
                  <button className="btn-primary px-3" disabled={busy} onClick={() => rename(p.id)} title="Save"><Check size={16} /></button>
                  <button className="btn-ghost px-3" onClick={() => setEditing(null)} title="Cancel"><X size={16} /></button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-navy-900">{p.name}</div>
                    <div className="text-xs text-slate-500">{counts[p.id] ?? 0} entries</div>
                  </div>
                  <div className="flex gap-1">
                    <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" title="Rename" onClick={() => { setEditing(p.id); setEditName(p.name); }}><Pencil size={15} /></button>
                    {portfolios.length > 1 && (
                      <button className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600" title="Delete" onClick={() => { setDeleting(p.id); setTyped(""); }}><Trash2 size={15} /></button>
                    )}
                  </div>
                </div>
              )}
              {deleting === p.id && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                  This deletes <b>{p.name}</b> and all {counts[p.id] ?? 0} of its entries for good. Type the portfolio name to confirm.
                  <div className="mt-2 flex gap-2">
                    <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={p.name} />
                    <button className="btn-danger" disabled={busy || typed.trim() !== p.name} onClick={() => remove(p)}>
                      {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Delete
                    </button>
                    <button className="btn-ghost" onClick={() => setDeleting(null)}>Cancel</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
        <form onSubmit={add} className="flex gap-2 border-t border-slate-100 p-5">
          <input className="input" placeholder="New portfolio, e.g. Zerodha or Spouse" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn-primary whitespace-nowrap" disabled={busy || !name.trim()}><Plus size={16} /> Add</button>
        </form>
        <p className="px-5 pb-5 text-xs text-slate-400">Each portfolio keeps its own FIFO order. &quot;All portfolios&quot; adds them together.</p>
      </section>

      <section className="card p-6 lg:col-span-2">
        <h2 className="flex items-center gap-2 font-bold text-navy-900"><Trophy size={18} className="text-gold-500" /> Share my return</h2>
        <p className="mt-2 text-sm text-slate-500">
          Show your overall % return (all portfolios) on the Leaderboard&apos;s returns table. Only your name and the % are shown: never amounts, stocks or trades.
        </p>
        <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
          <span className="text-sm font-semibold text-navy-900">{optedIn ? "Sharing is on" : "Sharing is off"}</span>
          <input type="checkbox" className="h-5 w-5 accent-[#0B1B3F]" checked={optedIn} disabled={busy} onChange={(e) => toggleSharing(e.target.checked)} />
        </label>
        {optedIn && (
          <p className="mt-2 text-xs text-slate-500">
            Shared now: {pct(sharing.returnPct)}. It refreshes whenever you open your journal.
          </p>
        )}
        <p className="mt-6 text-xs text-slate-400">Your journal is private. Admins only see anonymous group totals, such as how many members log a stock.</p>
      </section>
    </div>
  );
}
