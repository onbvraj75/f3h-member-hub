import { createClient } from "@/lib/supabase/server";
import { normalizePlan, type Plan } from "./calc";
import { PLAN_YEAR } from "./config";

export type LoadedPlan = { error: "setup" | "failed" } | { error: false; plan: Plan; seen: string | null };

/** The signed-in member's own plan (row-level security limits the table to its owner). */
export async function loadPlan(): Promise<LoadedPlan> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("planner_plans").select("data, updated_at").eq("plan_year", PLAN_YEAR).maybeSingle();
  if (error) return { error: ["42P01", "PGRST205"].includes(error.code) ? "setup" : "failed" };
  return { error: false, plan: normalizePlan(data?.data), seen: data?.updated_at ?? null };
}
