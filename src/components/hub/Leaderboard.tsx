"use client";
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Crown, Loader2, Minus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Avatar } from "@/components/ui/Avatar";
import { BadgeChip } from "@/components/ui/BadgeChip";
import { badgesFor } from "@/lib/hub";
import { addDays, formatWeekRange, monthStartIST, nextMonthStartIST, weekStartIST } from "@/lib/time";
import type { LeaderRow, MemberStats } from "@/lib/types";

type Tab = "week" | "month" | "all";

function rangeFor(tab: Tab, weekOffset: number, monthRef: Date): { from: Date | null; to: Date | null; prevFrom: Date | null; prevTo: Date | null } {
  if (tab === "week") {
    const from = addDays(weekStartIST(), weekOffset * 7);
    return { from, to: addDays(from, 7), prevFrom: addDays(from, -7), prevTo: from };
  }
  if (tab === "month") {
    const from = monthStartIST(monthRef);
    const prevFrom = monthStartIST(addDays(from, -1));
    return { from, to: nextMonthStartIST(monthRef), prevFrom, prevTo: from };
  }
  return { from: null, to: null, prevFrom: null, prevTo: null };
}

export function Leaderboard({ meId, stats }: { meId?: string; stats: MemberStats[] }) {
  const [tab, setTab] = useState<Tab>("week");
  const [weekOffset, setWeekOffset] = useState(0);
  const [rows, setRows] = useState<LeaderRow[] | null>(null);
  const [prev, setPrev] = useState<Map<string, number>>(new Map());
  const statsById = useMemo(() => new Map(stats.map((s) => [s.member_id, s])), [stats]);

  const monthRef = useMemo(() => new Date(), []);
  const range = useMemo(() => rangeFor(tab, weekOffset, monthRef), [tab, weekOffset, monthRef]);

  useEffect(() => {
    let alive = true;
    setRows(null);
    const supabase = createClient();
    const call = (from: Date | null, to: Date | null) =>
      supabase.rpc("leaderboard", { p_from: from?.toISOString() ?? null, p_to: to?.toISOString() ?? null }).then((r) => (r.data ?? []) as LeaderRow[]);
    Promise.all([call(range.from, range.to), tab === "all" ? Promise.resolve([]) : call(range.prevFrom, range.prevTo)]).then(([cur, before]) => {
      if (!alive) return;
      setRows(cur);
      setPrev(new Map(before.filter((r) => r.points > 0).map((r) => [r.member_id, r.rank])));
    });
    return () => { alive = false; };
  }, [range, tab]);

  const ranked = (rows ?? []).filter((r) => r.points > 0);
  const unranked = (rows ?? []).filter((r) => r.points === 0);
  const me = rows?.find((r) => r.member_id === meId);
  const podium = ranked.slice(0, 3);
  const label =
    tab === "week" ? (weekOffset === 0 ? "This week" : weekOffset === -1 ? "Last week" : formatWeekRange(range.from!))
    : tab === "month" ? new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(monthRef)
    : "All time";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl bg-white p-1 shadow-card ring-1 ring-slate-200">
          {([["week", "Weekly"], ["month", "This month"], ["all", "All time"]] as [Tab, string][]).map(([t, l]) => (
            <button key={t} onClick={() => { setTab(t); setWeekOffset(0); }} className={clsx("rounded-lg px-4 py-2 text-sm font-semibold transition", tab === t ? "bg-navy-900 text-white" : "text-slate-500 hover:text-navy-900")}>
              {l}
            </button>
          ))}
        </div>
        {tab === "week" && (
          <div className="flex items-center gap-2">
            <button className="btn-ghost px-2.5" onClick={() => setWeekOffset((w) => w - 1)} aria-label="Previous week"><ChevronLeft size={16} /></button>
            <div className="min-w-[150px] text-center">
              <div className="text-sm font-semibold text-navy-900">{label}</div>
              <div className="text-xs text-slate-500">{formatWeekRange(range.from!)}</div>
            </div>
            <button className="btn-ghost px-2.5" onClick={() => setWeekOffset((w) => Math.min(0, w + 1))} disabled={weekOffset === 0} aria-label="Next week"><ChevronRight size={16} /></button>
          </div>
        )}
      </div>

      {me && me.points > 0 && (
        <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-gold-500 to-gold-400 px-5 py-4 text-navy-950 shadow-lg shadow-gold-500/20">
          <div className="flex items-center gap-3">
            <Avatar name={me.full_name} size="sm" />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide opacity-70">Your rank · {label}</div>
              <div className="text-lg font-black">#{me.rank} <span className="text-sm font-semibold opacity-70">of {ranked.length}</span></div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-black tabular-nums">{me.points.toLocaleString("en-IN")}</div>
            <div className="text-xs font-semibold opacity-70">points</div>
          </div>
        </div>
      )}

      {rows === null ? (
        <div className="card grid place-items-center py-20 text-slate-400"><Loader2 className="animate-spin" /></div>
      ) : ranked.length === 0 ? (
        <div className="card py-16 text-center">
          <Crown className="mx-auto text-slate-300" size={44} />
          <p className="mt-4 font-semibold text-navy-900">No points yet for {label.toLowerCase()}</p>
          <p className="mt-1 text-sm text-slate-500">Check in at the next meeting to take the top spot.</p>
        </div>
      ) : (
        <>
          <Podium rows={podium} meId={meId} />
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="th w-16">Rank</th><th className="th">Member</th>
                    <th className="th hidden text-center sm:table-cell">Meetings</th>
                    {tab !== "all" && <th className="th hidden text-center sm:table-cell">Change</th>}
                    <th className="th text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ranked.map((r) => {
                    const before = prev.get(r.member_id);
                    const delta = before ? before - r.rank : null;
                    const badges = badgesFor(statsById.get(r.member_id));
                    return (
                      <tr key={r.member_id} className={clsx(r.member_id === meId && "bg-gold-50")}>
                        <td className="td font-bold text-slate-400">{r.rank <= 3 ? ["🥇", "🥈", "🥉"][r.rank - 1] : r.rank}</td>
                        <td className="td">
                          <div className="flex items-center gap-3">
                            <Avatar name={r.full_name} size="sm" />
                            <div className="min-w-0">
                              <div className="truncate font-medium text-navy-900">{r.full_name}{r.member_id === meId && <span className="ml-1 text-xs text-gold-700">(you)</span>}</div>
                              {badges.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{badges.map((b) => <BadgeChip key={b.key} badge={b} small />)}</div>}
                            </div>
                          </div>
                        </td>
                        <td className="td hidden text-center sm:table-cell">{r.sessions_attended}</td>
                        {tab !== "all" && (
                          <td className="td hidden text-center sm:table-cell">
                            {delta === null ? <span className="pill bg-sky-50 text-sky-700">New</span>
                              : delta > 0 ? <span className="inline-flex items-center gap-0.5 text-sm font-semibold text-emerald-600"><ArrowUp size={14} />{delta}</span>
                              : delta < 0 ? <span className="inline-flex items-center gap-0.5 text-sm font-semibold text-rose-600"><ArrowDown size={14} />{-delta}</span>
                              : <Minus size={14} className="mx-auto text-slate-300" />}
                          </td>
                        )}
                        <td className="td text-right text-base font-bold tabular-nums text-navy-900">{r.points.toLocaleString("en-IN")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {unranked.length > 0 && (
              <div className="border-t border-slate-100 bg-slate-50 px-5 py-3 text-xs text-slate-500">
                {unranked.length} member{unranked.length === 1 ? "" : "s"} haven't scored yet in this period.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Podium({ rows, meId }: { rows: LeaderRow[]; meId?: string }) {
  const order = [rows[1], rows[0], rows[2]];
  const style = [
    { h: "h-28", ring: "ring-slate-300", bg: "from-slate-200 to-slate-100", label: "2nd", delay: "0.15s" },
    { h: "h-40", ring: "ring-gold-400", bg: "from-gold-400 to-gold-200", label: "1st", delay: "0s" },
    { h: "h-20", ring: "ring-amber-700/40", bg: "from-amber-600/50 to-amber-200", label: "3rd", delay: "0.3s" },
  ];
  return (
    <div className="card overflow-hidden bg-gradient-to-b from-navy-950 to-navy-800 px-4 pt-8 sm:px-10">
      <div className="mx-auto grid max-w-2xl grid-cols-3 items-end gap-3 sm:gap-6">
        {order.map((r, i) =>
          r ? (
            <div key={r.member_id} className="flex animate-rise flex-col items-center" style={{ animationDelay: style[i].delay }}>
              {i === 1 && <Crown className="mb-1 text-gold-400" size={28} />}
              <Avatar name={r.full_name} size={i === 1 ? "xl" : "lg"} className={clsx("ring-4", style[i].ring)} />
              <div className="mt-2 max-w-full truncate text-center text-sm font-semibold text-white">{r.full_name}{r.member_id === meId && " (you)"}</div>
              <div className="text-sm font-bold tabular-nums text-gold-300">{r.points.toLocaleString("en-IN")} pts</div>
              <div className={clsx("mt-3 grid w-full place-items-start justify-center rounded-t-xl bg-gradient-to-b pt-3 text-lg font-black text-navy-900", style[i].h, style[i].bg)}>
                {style[i].label}
              </div>
            </div>
          ) : (
            <div key={i} />
          ),
        )}
      </div>
    </div>
  );
}
