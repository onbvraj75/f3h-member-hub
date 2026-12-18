import type { LucideIcon } from "lucide-react";
import { BookOpen, CalendarSearch, ClipboardCheck, Crosshair, Microscope, PiggyBank, ShieldCheck, TimerOff } from "lucide-react";

export type HabitKind = "daily" | "weekly";
export type Habit = { key: string; kind: HabitKind; title: string; detail: string; why: string; icon: LucideIcon };

/**
 * The investor habits. Keys must match public.habit_kind() in the habit_tracker migration.
 * Daily habits are ticked for each market day (Mon–Fri); weekly habits once per week.
 */
export const HABITS: Habit[] = [
  {
    key: "follow_plan", kind: "daily", icon: Crosshair,
    title: "Followed my plan, no impulse trades",
    detail: "Every buy or sell today had a written reason. No tips, no FOMO.",
    why: "Most losses start with a trade you can't explain a week later.",
  },
  {
    key: "log_trades", kind: "daily", icon: ClipboardCheck,
    title: "Logged today's trades",
    detail: "Any trade is in my Trading journal with its reason. Tick it on days with no trades too.",
    why: "What you record, you can review. What you don't, you repeat.",
  },
  {
    key: "learn_20", kind: "daily", icon: BookOpen,
    title: "20 minutes of learning",
    detail: "A book, an annual report, a concall or F3H material.",
    why: "Knowledge compounds like money: a little every day.",
  },
  {
    key: "risk_rules", kind: "daily", icon: ShieldCheck,
    title: "Respected my risk rules",
    detail: "Stop-losses kept, no stock above my position-size limit, no averaging down a broken idea.",
    why: "Protecting capital comes before growing it.",
  },
  {
    key: "limit_screen", kind: "daily", icon: TimerOff,
    title: "Checked prices at most twice",
    detail: "No watching every tick during market hours.",
    why: "Watching too often leads to overtrading and stress.",
  },
  {
    key: "portfolio_review", kind: "weekly", icon: CalendarSearch,
    title: "Weekly portfolio review",
    detail: "Is each holding's reason still true? Is any sector too heavy?",
    why: "Sell when the story changes, not when the price wobbles.",
  },
  {
    key: "deep_dive", kind: "weekly", icon: Microscope,
    title: "Studied one company in depth",
    detail: "Read its annual report or concall, or scored it on the Six Engine model.",
    why: "Conviction comes from your own research, not someone else's tip.",
  },
  {
    key: "invest_savings", kind: "weekly", icon: PiggyBank,
    title: "Invested my savings as planned",
    detail: "My SIP or set share of income went into investments.",
    why: "Steady investing beats perfect timing.",
  },
];

export const DAILY = HABITS.filter((h) => h.kind === "daily");
export const WEEKLY = HABITS.filter((h) => h.kind === "weekly");
export const MARKET_DAYS = 5;

/** Points: daily ticks 4 each (5 habits × 5 days = 100), weekly 20 each (60), weekly learning 40. */
export const POINTS = { daily: 4, weekly: 20, learning: 40 } as const;
export const MAX_POINTS = DAILY.length * MARKET_DAYS * POINTS.daily + WEEKLY.length * POINTS.weekly + POINTS.learning;
/** A week counts towards the streak at this share of the maximum or more. */
export const STREAK_SHARE = 0.6;

export const LEVELS = [
  { min: 0.8, label: "Disciplined investor", tone: "bg-gold-500 text-navy-950" },
  { min: 0.6, label: "On track", tone: "bg-emerald-100 text-emerald-800" },
  { min: 0.3, label: "Building habits", tone: "bg-sky-100 text-sky-800" },
  { min: 0, label: "Getting started", tone: "bg-slate-100 text-slate-600" },
] as const;

/** Prompts for the weekly learning. */
export const LEARNING_PROMPTS = {
  learned: { label: "My biggest learning this week", placeholder: "e.g. A rising promoter pledge was the warning sign I missed in XYZ." },
  mistake: { label: "A mistake I made, or avoided", placeholder: "e.g. Nearly bought on a WhatsApp tip; checked the numbers first and skipped it." },
  next_step: { label: "One thing I'll do next week", placeholder: "e.g. Write a sell rule for every stock I hold." },
} as const;
