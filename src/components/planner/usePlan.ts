"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { PLAN_YEAR } from "@/lib/planner/config";
import { emptyPlan, type Plan, type Row, type Value } from "@/lib/planner/calc";

export type SaveState = "saved" | "saving" | "error" | "conflict";
const WAIT_MS = 900;

/** Holds the plan and saves it shortly after each change. Never overwrites a newer copy saved on another device. */
export function usePlan(initial: Plan, initialSeen: string | null) {
  const [plan, setPlan] = useState(initial);
  const [state, setState] = useState<SaveState>("saved");
  const latest = useRef(initial);
  const stored = useRef(initial);
  const seen = useRef(initialSeen);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const running = useRef<Promise<boolean> | null>(null);
  const conflict = useRef(false);

  /** Saves everything typed so far. Resolves to true once the database has it. */
  const flush = useCallback((): Promise<boolean> => {
    clearTimeout(timer.current);
    if (running.current) return running.current;
    const run = async () => {
      while (latest.current !== stored.current) {
        if (conflict.current) return false;
        const sending = latest.current;
        setState("saving");
        const { data, error } = await createClient().rpc("save_plan", { p_year: PLAN_YEAR, p_data: sending, p_seen: seen.current });
        if (error) { setState("error"); return false; }
        if (!data) { conflict.current = true; setState("conflict"); return false; }
        seen.current = data as string;
        stored.current = sending;
      }
      if (conflict.current) return false;
      setState("saved");
      return true;
    };
    running.current = run().catch(() => { setState("error"); return false; }).finally(() => { running.current = null; });
    return running.current;
  }, []);

  const change = useCallback((next: (p: Plan) => Plan) => {
    latest.current = next(latest.current);
    setPlan(latest.current);
    if (conflict.current) return;
    setState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, WAIT_MS);
  }, [flush]);

  const setField = useCallback((key: string, v: Value) => change((p) => ({ ...p, fields: { ...p.fields, [key]: v } })), [change]);
  const setRows = useCallback((key: string, make: (rows: Row[]) => Row[]) => change((p) => ({ ...p, rows: { ...p.rows, [key]: make(p.rows[key] ?? []) } })), [change]);

  /** Deletes the plan for good and starts an empty one. Resolves to false if the database refused. */
  const erase = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    await running.current;
    const { error } = await createClient().from("planner_plans").delete().eq("plan_year", PLAN_YEAR);
    if (error) return false;
    seen.current = null;
    conflict.current = false;
    latest.current = stored.current = emptyPlan();
    setPlan(latest.current);
    setState("saved");
    return true;
  }, []);

  useEffect(() => {
    const unsaved = () => latest.current !== stored.current;
    const leaving = (e: BeforeUnloadEvent) => { if (unsaved()) e.preventDefault(); };
    const hidden = () => { if (document.visibilityState === "hidden" && unsaved()) void flush(); };
    const online = () => { if (unsaved()) void flush(); };
    window.addEventListener("beforeunload", leaving);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("beforeunload", leaving);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("online", online);
      if (unsaved()) void flush(); // moving to another page in the hub
    };
  }, [flush]);

  return { plan, state, setField, setRows, flush, erase };
}
