import Link from "next/link";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Flame, Lightbulb, Medal } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { loadHabits } from "@/lib/habits/load";
import { HABITS, MAX_POINTS, STREAK_SHARE } from "@/lib/habits/config";
import { addDaysIso, habitRates, levelFor, pointsFor } from "@/lib/habits/score";
import { formatWeekRange } from "@/lib/time";
import { HabitShell, HabitsSetupNeeded } from "@/components/habits/HabitShell";
import { HabitWeek } from "@/components/habits/HabitWeek";
import { LearningForm } from "@/components/habits/LearningForm";
import { FocusHint } from "@/components/habits/FocusHint";
import { Avatar } from "@/components/ui/Avatar";

export const metadata = { title: "Investor habits · F3H" };

const weekRange = (monday: string) => formatWeekRange(new Date(monday + "T00:00:00+05:30"));

function Stat({ label, value, hint, icon: Icon }: { label: string; value: React.ReactNode; hint: React.ReactNode; icon: typeof Flame }) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy-900/5 text-navy-800"><Icon size={18} /></span>
      </div>
      <div className="mt-2 text-3xl font-bold tracking-tight text-navy-900 tabular-nums">{value}</div>
      <div className="mt-1 text-xs text-slate-500">{hint}</div>
    </div>
  );
}

export default async function HabitsPage({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  const { w } = await searchParams;
  const [viewer, data] = await Promise.all([getViewer(), loadHabits(w)]);
  if (data.setupNeeded) return <HabitShell><HabitsSetupNeeded /></HabitShell>;
  const { monday, thisMonday, today, editable, checks, learnings, board, history } = data;

  const weekChecks = checks.filter((c) => c.day >= monday && c.day <= addDaysIso(monday, 6));
  const learning = learnings.find((l) => l.week_start === monday) ?? null;
  const lastNextStep = learnings.find((l) => l.week_start === addDaysIso(monday, -7))?.next_step ?? null;

  const ranked = board
    .map((r) => ({ ...r, ...pointsFor(r.daily_ticks, r.weekly_ticks, r.has_learning) }))
    .sort((a, b) => b.points - a.points || a.full_name.localeCompare(b.full_name));
  const myRank = viewer.member ? ranked.findIndex((r) => r.member_id === viewer.member!.id) + 1 : 0;

  // Weakest habit over the last 4 full weeks (needs at least one week of use to say anything).
  const last4 = [1, 2, 3, 4].map((i) => addDaysIso(thisMonday, -7 * i));
  const rates = habitRates(checks, last4);
  const used = checks.some((c) => c.day >= last4[3] && c.day < thisMonday);
  const focus = used ? HABITS.map((h) => ({ h, r: rates.get(h.key) ?? 0 })).sort((a, b) => a.r - b.r)[0] : null;

  const isThisWeek = monday === thisMonday;
  const prev = addDaysIso(monday, -7);
  const next = addDaysIso(monday, 7);
  const best = Math.max(...history.map((h) => h.points), 1);

  return (
    <HabitShell
      actions={
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
          <Link href={`/habits?w=${prev}`} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-50" title="Previous week"><ChevronLeft size={18} /></Link>
          <span className="whitespace-nowrap px-2 text-sm font-semibold text-navy-900">{isThisWeek ? "This week · " : ""}{weekRange(monday)}</span>
          {isThisWeek ? (
            <span className="grid h-9 w-9 place-items-center text-slate-200"><ChevronRight size={18} /></span>
          ) : (
            <Link href={next === thisMonday ? "/habits" : `/habits?w=${next}`} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-50" title="Next week"><ChevronRight size={18} /></Link>
          )}
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <HabitWeek key={monday} monday={monday} today={today} editable={editable} checks={weekChecks} hasLearning={!!learning}>
            <Stat label="Streak" icon={Flame} value={<>{data.streak}<span className="ml-1 text-base font-semibold text-slate-400">wk</span></>} hint={`Weeks in a row at ${Math.round(STREAK_SHARE * MAX_POINTS)}+ pts`} />
            <Stat label="Rank" icon={Medal} value={myRank ? `#${myRank}` : "–"} hint={ranked.length ? `of ${ranked.length} members tracking this week` : "Nobody has ticked a habit yet"} />
            <Stat label="Learning" icon={Lightbulb} value={learning ? "Done" : "Not yet"} hint={learning ? (learning.shared ? "Shared with members" : "Private") : "Write it below for 40 pts"} />
          </HabitWeek>
          <LearningForm key={`l-${monday}-${learning?.updated_at ?? ""}`} monday={monday} editable={editable && monday <= today} learning={learning} lastNextStep={lastNextStep} />
        </div>

        <aside className="min-w-0 space-y-6">
          {focus && isThisWeek && <FocusHint habit={focus.h} rate={focus.r} />}

          <section className="card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-bold text-navy-900">Habit board</h2>
              <p className="text-xs text-slate-500">Points only. Nobody sees which habits you ticked.</p>
            </div>
            {ranked.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">Be the first to tick a habit this week.</p>
            ) : (
              <ol className="divide-y divide-slate-100">
                {ranked.slice(0, 10).map((r, i) => {
                  const lvl = levelFor(r.share);
                  const me = r.member_id === viewer.member?.id;
                  return (
                    <li key={r.member_id} className={clsx("flex items-center gap-3 px-5 py-2.5", me && "bg-gold-50")}>
                      <span className={clsx("w-5 text-right text-sm font-bold", i < 3 ? "text-gold-600" : "text-slate-400")}>{i + 1}</span>
                      <Avatar name={r.full_name} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-navy-900">{r.full_name}{me && <span className="ml-1.5 text-xs text-gold-700">you</span>}</span>
                        <span className="text-[11px] text-slate-500">{lvl.label}{r.has_learning && " · learning ✓"}</span>
                      </span>
                      <span className="text-sm font-bold tabular-nums text-navy-900">{r.points}</span>
                    </li>
                  );
                })}
              </ol>
            )}
            {myRank > 10 && <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-500">You are #{myRank} with {ranked[myRank - 1].points} pts.</p>}
          </section>

          <section className="card p-5">
            <h2 className="font-bold text-navy-900">Your last 8 weeks</h2>
            <p className="text-xs text-slate-500">Points per week. The line is the streak bar ({Math.round(STREAK_SHARE * MAX_POINTS)} pts).</p>
            <div className="relative mt-4 flex h-32 items-end gap-2">
              <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-gold-500" style={{ bottom: `${(STREAK_SHARE * MAX_POINTS / Math.max(best, MAX_POINTS * STREAK_SHARE)) * 100}%` }} />
              {history.map((h) => (
                <Link key={h.monday} href={h.monday === thisMonday ? "/habits" : `/habits?w=${h.monday}`} className="group flex h-full flex-1 flex-col justify-end" title={`${weekRange(h.monday)}: ${h.points} pts`}>
                  <div
                    className={clsx("w-full rounded-t-md transition group-hover:opacity-80", h.monday === monday ? "bg-gold-500" : h.points >= STREAK_SHARE * MAX_POINTS ? "bg-navy-800" : "bg-slate-300")}
                    style={{ height: `${Math.max(3, (h.points / Math.max(best, MAX_POINTS * STREAK_SHARE)) * 100)}%` }}
                  />
                </Link>
              ))}
            </div>
            <div className="mt-1 flex gap-2 text-center text-[10px] text-slate-400">
              {history.map((h) => <span key={h.monday} className="flex-1">{new Date(h.monday + "T00:00:00Z").getUTCDate()}/{new Date(h.monday + "T00:00:00Z").getUTCMonth() + 1}</span>)}
            </div>
          </section>

          <section className="card p-5 text-xs text-slate-500">
            <h2 className="mb-2 text-sm font-bold text-navy-900">How points work</h2>
            <ul className="space-y-1">
              <li>Each daily habit on a market day: <b className="text-navy-900">4 pts</b> (up to 100)</li>
              <li>Each weekly habit: <b className="text-navy-900">20 pts</b> (up to 60)</li>
              <li>Weekly learning: <b className="text-navy-900">40 pts</b></li>
              <li>You can fill in this week and last week. Be honest: the score is for you.</li>
            </ul>
          </section>
        </aside>
      </div>
    </HabitShell>
  );
}
