import { createClient } from "@/lib/supabase/server";
import { addDaysIso, isMonday, istDay, scoreWeek, streak, weekOf, type Check } from "./score";

export type Learning = { week_start: string; learned: string; mistake: string | null; next_step: string | null; shared: boolean; updated_at: string };
export type BoardRow = { member_id: string; full_name: string; daily_ticks: number; weekly_ticks: number; has_learning: boolean };
export type SharedLearning = { member_id: string; full_name: string; week_start: string; learned: string; mistake: string | null; next_step: string | null; updated_at: string };

export const HISTORY_WEEKS = 8; // shown as a chart
const STREAK_WEEKS = 26; // loaded to count a streak (well under the API's 1,000-row page)

/** Weeks before last week are read-only, as the database also enforces. */
export const editableFrom = (thisMonday: string) => addDaysIso(thisMonday, -7);

export type HabitData =
  | { setupNeeded: true }
  | {
      setupNeeded: false;
      today: string;
      thisMonday: string;
      monday: string; // the week being viewed
      editable: boolean;
      checks: Check[]; // the viewer's ticks over the last 26 weeks (and the viewed week)
      learnings: Learning[]; // all of the viewer's learnings, newest first
      board: BoardRow[];
      history: { monday: string; points: number }[]; // oldest first, ending this week
      streak: number;
    };

export async function loadHabits(weekParam?: string): Promise<HabitData> {
  const supabase = await createClient();
  const today = istDay();
  const thisMonday = weekOf();
  const monday = weekParam && isMonday(weekParam) && weekParam <= thisMonday ? weekParam : thisMonday;
  const oldest = [monday, addDaysIso(thisMonday, -7 * (STREAK_WEEKS - 1))].sort()[0];

  const [ch, ln, bd] = await Promise.all([
    supabase.from("habit_checks").select("habit_key, day").gte("day", oldest).order("day"),
    supabase.from("habit_learnings").select("week_start, learned, mistake, next_step, shared, updated_at").order("week_start", { ascending: false }),
    supabase.rpc("habit_board", { p_week: monday }),
  ]);
  if (ch.error || ln.error) return { setupNeeded: true };

  const checks = (ch.data ?? []) as Check[];
  const learnings = (ln.data ?? []) as Learning[];
  const learned = new Set(learnings.map((l) => l.week_start));

  const weeks = Array.from({ length: STREAK_WEEKS }, (_, i) => {
    const m = addDaysIso(thisMonday, -7 * (STREAK_WEEKS - 1 - i));
    return { monday: m, points: scoreWeek(checks, m, learned.has(m)).points };
  });
  const history = weeks.slice(-HISTORY_WEEKS);

  return {
    setupNeeded: false,
    today,
    thisMonday,
    monday,
    editable: monday >= editableFrom(thisMonday),
    checks,
    learnings,
    board: ((bd.data ?? []) as BoardRow[]).map((r) => ({ ...r, daily_ticks: Number(r.daily_ticks), weekly_ticks: Number(r.weekly_ticks) })),
    history,
    streak: streak(new Map(weeks.map((h) => [h.monday, h.points])), thisMonday),
  };
}

export async function loadSharedLearnings(): Promise<SharedLearning[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shared_learnings", { p_limit: 40 });
  return error ? [] : ((data ?? []) as SharedLearning[]);
}
