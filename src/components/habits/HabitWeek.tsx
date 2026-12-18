"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import { Check, Info, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DAILY, MAX_POINTS, POINTS, WEEKLY, type Habit } from "@/lib/habits/config";
import { levelFor, marketDays, scoreWeek, type Check as Tick } from "@/lib/habits/score";

const key = (habit: string, day: string) => `${habit}|${day}`;
const dayLabel = (iso: string) => {
  const d = new Date(iso + "T00:00:00Z");
  return { dow: d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" }), date: d.getUTCDate() };
};

type Props = {
  monday: string;
  today: string;
  editable: boolean;
  checks: Tick[]; // this week's ticks
  hasLearning: boolean;
  children?: React.ReactNode; // more stat cards, shown after the score
};

export function HabitWeek({ monday, today, editable, checks, hasLearning, children }: Props) {
  const router = useRouter();
  const [ticked, setTicked] = useState(() => new Set(checks.map((c) => key(c.habit_key, c.day))));
  const [busy, setBusy] = useState<string | null>(null);
  const days = marketDays(monday);

  const score = useMemo(
    () => scoreWeek([...ticked].map((k) => { const [habit_key, day] = k.split("|"); return { habit_key, day }; }), monday, hasLearning),
    [ticked, monday, hasLearning],
  );
  const level = levelFor(score.share);

  const canTick = (day: string) => editable && day <= today;

  async function toggle(h: Habit, day: string) {
    if (!canTick(day) || busy) return;
    const k = key(h.key, day);
    const on = !ticked.has(k);
    const next = new Set(ticked);
    if (on) next.add(k); else next.delete(k);
    setTicked(next);
    setBusy(k);
    const supabase = createClient();
    const { error } = on
      ? await supabase.from("habit_checks").insert({ habit_key: h.key, day })
      : await supabase.from("habit_checks").delete().eq("habit_key", h.key).eq("day", day);
    setBusy(null);
    if (error && !(on && error.code === "23505")) {
      setTicked(ticked);
      toast.error(error.message.includes("row-level security") ? "This day can't be changed any more." : error.message);
      return;
    }
    if (on && h.kind === "daily" && DAILY.every((d) => next.has(key(d.key, day)))) {
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.7 }, colors: ["#E0A526", "#F2C96A", "#0B1B3F", "#ffffff"] });
      toast.success(day === today ? "All 5 daily habits done today. Well played!" : "All 5 daily habits done for that day.");
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="card relative overflow-hidden border-gold-300/60 bg-gradient-to-br from-white to-gold-50 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Habit score</div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-3xl font-bold tracking-tight text-navy-900 tabular-nums">{score.points}</span>
            <span className="text-sm font-semibold text-slate-400">/ {MAX_POINTS}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-600 transition-all duration-500" style={{ width: `${Math.round(score.share * 100)}%` }} />
          </div>
          <span className={clsx("pill mt-3", level.tone)}>{level.label}</span>
        </div>
        {children}
      </div>

      {!editable && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
          <Lock size={14} /> Weeks before last week are read-only.
        </div>
      )}

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-bold text-navy-900">Daily habits <span className="font-normal text-slate-400">· market days</span></h2>
          <p className="text-xs text-slate-500">{POINTS.daily} pts per tick · {score.daily} of {DAILY.length * days.length} done</p>
        </div>
        <div className="hidden items-end border-b border-slate-100 px-5 py-3 sm:flex">
          <span className="flex-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Habit</span>
          <div className="flex gap-2">
            {days.map((d) => <DayHead key={d} iso={d} today={today} />)}
          </div>
        </div>
        <ul className="divide-y divide-slate-100">
          {DAILY.map((h) => (
            <li key={h.key} className="flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center">
              <div className="flex-1"><HabitLabel h={h} /></div>
              <div className="grid grid-cols-5 gap-2 sm:flex">
                {days.map((d) => (
                  <div key={d} className="flex flex-col items-center gap-1 sm:w-11">
                    <span className="sm:hidden"><DayHead iso={d} today={today} compact /></span>
                    <TickButton on={ticked.has(key(h.key, d))} disabled={!canTick(d)} pending={busy === key(h.key, d)} onClick={() => toggle(h, d)} label={`${h.title}, ${d}`} />
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-bold text-navy-900">Weekly habits</h2>
          <p className="text-xs text-slate-500">{POINTS.weekly} pts each · {score.weekly} of {WEEKLY.length} done</p>
        </div>
        <ul className="divide-y divide-slate-100">
          {WEEKLY.map((h) => (
            <li key={h.key} className="flex items-center justify-between gap-4 px-5 py-3">
              <HabitLabel h={h} />
              <TickButton on={ticked.has(key(h.key, monday))} disabled={!canTick(monday)} pending={busy === key(h.key, monday)} onClick={() => toggle(h, monday)} label={h.title} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function DayHead({ iso, today, compact }: { iso: string; today: string; compact?: boolean }) {
  const l = dayLabel(iso);
  const isToday = iso === today;
  if (compact) return <span className={clsx("text-[10px] font-semibold uppercase", isToday ? "text-gold-700" : "text-slate-400")}>{l.dow} {l.date}</span>;
  return (
    <div className={clsx("w-11 text-center text-xs font-semibold", isToday ? "text-gold-700" : "text-slate-500")}>
      <div className="uppercase tracking-wide">{l.dow}</div>
      <div className={clsx("mx-auto mt-0.5 grid h-6 w-6 place-items-center rounded-full text-[11px]", isToday && "bg-gold-500 text-navy-950")}>{l.date}</div>
    </div>
  );
}

function HabitLabel({ h }: { h: Habit }) {
  const Icon = h.icon;
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-navy-900/5 text-navy-800"><Icon size={18} /></span>
      <div>
        <div className="text-sm font-semibold text-navy-900">{h.title}</div>
        <div className="text-xs text-slate-500">{h.detail}</div>
        <div className="mt-0.5 flex items-center gap-1 text-[11px] italic text-gold-700"><Info size={11} className="shrink-0" /> {h.why}</div>
      </div>
    </div>
  );
}

function TickButton({ on, disabled, pending, onClick, label }: { on: boolean; disabled: boolean; pending: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      aria-label={label}
      className={clsx(
        "grid h-9 w-9 shrink-0 place-items-center rounded-xl border-2 transition",
        on ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-200 bg-white text-transparent",
        !disabled && !on && "hover:border-gold-400 hover:text-gold-400",
        disabled && !on && "border-dashed bg-slate-50",
        disabled && "cursor-not-allowed",
        disabled && on && "opacity-70",
        pending && "animate-pulse",
      )}
    >
      <Check size={18} strokeWidth={3} />
    </button>
  );
}
