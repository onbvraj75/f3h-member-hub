import { DAILY, HABITS, LEVELS, MARKET_DAYS, MAX_POINTS, POINTS, STREAK_SHARE, WEEKLY } from "./config";
import { IST_OFFSET_MS, weekStartIST } from "@/lib/time";

export type Check = { habit_key: string; day: string }; // day = YYYY-MM-DD (India date)

const DAY_MS = 86_400_000;

/** India calendar date of `d` as YYYY-MM-DD. */
export const istDay = (d: Date = new Date()) => new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
/** Monday (YYYY-MM-DD) of the India week containing `d`. */
export const weekOf = (d: Date = new Date()) => istDay(weekStartIST(d));
export const addDaysIso = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * DAY_MS).toISOString().slice(0, 10);
export const isMonday = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && new Date(iso + "T00:00:00Z").getUTCDay() === 1;
/** The market days (Mon–Fri) of the week starting on `monday`. */
export const marketDays = (monday: string) => Array.from({ length: MARKET_DAYS }, (_, i) => addDaysIso(monday, i));

const KIND = new Map(HABITS.map((h) => [h.key, h.kind]));

export type WeekScore = { daily: number; weekly: number; learning: boolean; points: number; share: number };

export function pointsFor(daily: number, weekly: number, learning: boolean): WeekScore {
  const d = Math.min(daily, DAILY.length * MARKET_DAYS);
  const w = Math.min(weekly, WEEKLY.length);
  const points = d * POINTS.daily + w * POINTS.weekly + (learning ? POINTS.learning : 0);
  return { daily: d, weekly: w, learning, points, share: points / MAX_POINTS };
}

/** Score one week from a member's ticks. Ticks outside the week, or on the wrong day, don't count. */
export function scoreWeek(checks: Check[], monday: string, hasLearning: boolean): WeekScore {
  const friday = addDaysIso(monday, MARKET_DAYS - 1);
  let daily = 0;
  let weekly = 0;
  for (const c of checks) {
    const kind = KIND.get(c.habit_key);
    if (kind === "daily" && c.day >= monday && c.day <= friday) daily++;
    else if (kind === "weekly" && c.day === monday) weekly++;
  }
  return pointsFor(daily, weekly, hasLearning);
}

export const levelFor = (share: number) => LEVELS.find((l) => share >= l.min) ?? LEVELS[LEVELS.length - 1];

/**
 * Consecutive weeks, ending now, that reached the streak bar. The current week only counts once it
 * reaches the bar, so an unfinished week never breaks a streak.
 */
export function streak(pointsByWeek: Map<string, number>, thisMonday: string): number {
  const bar = MAX_POINTS * STREAK_SHARE;
  let week = (pointsByWeek.get(thisMonday) ?? 0) >= bar ? thisMonday : addDaysIso(thisMonday, -7);
  let n = 0;
  while ((pointsByWeek.get(week) ?? 0) >= bar) {
    n++;
    week = addDaysIso(week, -7);
  }
  return n;
}

/** How many times each habit was ticked in a set of weeks, as a share of the chances to tick it. */
export function habitRates(checks: Check[], mondays: string[]): Map<string, number> {
  const set = new Set(mondays);
  const counts = new Map<string, number>();
  for (const c of checks) {
    const kind = KIND.get(c.habit_key);
    if (!kind) continue;
    const monday = weekOf(new Date(c.day + "T06:00:00Z"));
    if (!set.has(monday)) continue;
    counts.set(c.habit_key, (counts.get(c.habit_key) ?? 0) + 1);
  }
  const rates = new Map<string, number>();
  for (const h of HABITS) {
    const chances = mondays.length * (h.kind === "daily" ? MARKET_DAYS : 1);
    rates.set(h.key, chances ? (counts.get(h.key) ?? 0) / chances : 0);
  }
  return rates;
}
