import Link from "next/link";
import clsx from "clsx";
import { TrendingUp } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { pct, tone } from "@/lib/journal/format";

type Row = { member_id: string; full_name: string; return_pct: number; updated_at: string };

/** Opt-in table of members' overall % return from their trading journals. Names and % only. */
export async function ReturnsBoard({ meId }: { meId?: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("journal_returns_board");
  if (error) return null; // journal tables not set up yet
  const rows = (data ?? []) as Row[];
  return (
    <section className="card mt-8 overflow-hidden">
      <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex items-center gap-2 font-bold text-navy-900"><TrendingUp size={18} className="text-gold-500" /> Portfolio returns</h2>
        <p className="text-xs text-slate-500">
          Members who chose to share their overall % return from the Trading journal. <Link href="/journal/portfolios" className="underline">Share yours</Link>
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="p-6 text-sm text-slate-500">Nobody is sharing their return yet.</p>
      ) : (
        <ol className="divide-y divide-slate-100">
          {rows.map((r, i) => (
            <li key={r.member_id} className={clsx("flex items-center justify-between px-5 py-3", r.member_id === meId && "bg-gold-50")}>
              <span className="flex items-center gap-3">
                <span className="w-6 text-right text-sm font-bold text-slate-400">{i + 1}</span>
                <span className="font-semibold text-navy-900">{r.full_name}{r.member_id === meId && <span className="ml-2 text-xs text-gold-700">you</span>}</span>
              </span>
              <span className="text-right">
                <span className={clsx("font-bold tabular-nums", tone(Number(r.return_pct)))}>{pct(Number(r.return_pct))}</span>
                <span className="block text-[11px] text-slate-400">updated {new Date(r.updated_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
