import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, weekStartIST } from "./time";
import { SESSION_SELECT, type HubApp, type LeaderRow, type MemberStats, type Session } from "./types";

export async function fetchLeaderboard(supabase: SupabaseClient, from: Date | null, to: Date | null): Promise<LeaderRow[]> {
  const { data } = await supabase.rpc("leaderboard", { p_from: from?.toISOString() ?? null, p_to: to?.toISOString() ?? null });
  return (data ?? []) as LeaderRow[];
}

export async function fetchWeekBoards(supabase: SupabaseClient, weekStart = weekStartIST()) {
  const [thisWeek, lastWeek, allTime] = await Promise.all([
    fetchLeaderboard(supabase, weekStart, addDays(weekStart, 7)),
    fetchLeaderboard(supabase, addDays(weekStart, -7), weekStart),
    fetchLeaderboard(supabase, null, null),
  ]);
  return { thisWeek, lastWeek, allTime };
}

export async function fetchStats(supabase: SupabaseClient): Promise<MemberStats[]> {
  const { data } = await supabase.rpc("member_stats");
  return (data ?? []) as MemberStats[];
}

/** Sessions whose check-in has not closed yet, soonest first. */
export async function fetchActiveSessions(supabase: SupabaseClient): Promise<Session[]> {
  const { data } = await supabase
    .from("sessions")
    .select(SESSION_SELECT)
    .gte("checkin_closes_at", new Date().toISOString())
    .order("starts_at", { ascending: true })
    .limit(6);
  return (data ?? []) as Session[];
}

export async function fetchApps(supabase: SupabaseClient, includeInactive = false): Promise<HubApp[]> {
  let q = supabase.from("apps").select("*").order("sort_order").order("name");
  if (!includeInactive) q = q.eq("is_active", true);
  const { data } = await q;
  return (data ?? []) as HubApp[];
}
