import Link from "next/link";
import clsx from "clsx";
import { Avatar } from "@/components/ui/Avatar";
import type { LeaderRow } from "@/lib/types";

const MEDAL = ["🥇", "🥈", "🥉"];

export function MiniLeaderboard({ rows, meId }: { rows: LeaderRow[]; meId?: string }) {
  const top = rows.filter((r) => r.points > 0).slice(0, 5);
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-navy-900">This week's top 5</h3>
        <Link href="/leaderboard" className="text-sm font-medium text-gold-700 hover:text-gold-600">Full board →</Link>
      </div>
      {top.length === 0 ? (
        <p className="mt-6 rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">No points yet this week. Be the first to check in!</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {top.map((r) => (
            <li key={r.member_id} className={clsx("flex items-center gap-3 py-3", r.member_id === meId && "-mx-2 rounded-xl bg-gold-50 px-2")}>
              <span className="w-6 text-center text-sm font-bold text-slate-400">{MEDAL[r.rank - 1] ?? r.rank}</span>
              <Avatar name={r.full_name} size="sm" />
              <span className="flex-1 truncate text-sm font-medium text-navy-900">{r.full_name}{r.member_id === meId && <span className="ml-1 text-xs text-gold-700">(you)</span>}</span>
              <span className="text-sm font-bold tabular-nums text-navy-900">{r.points.toLocaleString("en-IN")}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
