import type { MemberStats, Session } from "./types";

export const POINTS = { saturday: 250, monday: 150, special: 100 } as const;

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function firstName(name: string) {
  return name.split(/\s+/)[0] ?? name;
}

export type SessionPhase = "upcoming" | "open" | "closed";

export function sessionPhase(s: Session, now: Date = new Date()): SessionPhase {
  const t = now.getTime();
  if (t < new Date(s.checkin_opens_at).getTime()) return "upcoming";
  if (t <= new Date(s.checkin_closes_at).getTime()) return "open";
  return "closed";
}

/** The session to feature: one whose check-in is open, else the next upcoming one. */
export function featuredSession(sessions: Session[], now: Date = new Date()): Session | null {
  const open = sessions.find((s) => sessionPhase(s, now) === "open");
  if (open) return open;
  return sessions.filter((s) => sessionPhase(s, now) === "upcoming").sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0] ?? null;
}

export interface Badge {
  key: string;
  label: string;
  hint: string;
  tone: "gold" | "navy" | "emerald" | "rose";
}

export function badgesFor(stats: MemberStats | undefined | null): Badge[] {
  if (!stats) return [];
  const out: Badge[] = [];
  if (stats.perfect_weeks > 0)
    out.push({ key: "perfect", label: `Perfect Week${stats.perfect_weeks > 1 ? ` ×${stats.perfect_weeks}` : ""}`, hint: "Attended both meetings in a week", tone: "gold" });
  const best = stats.best_streak;
  const tier = best >= 12 ? 12 : best >= 8 ? 8 : best >= 4 ? 4 : 0;
  if (tier) out.push({ key: `streak${tier}`, label: `Streak ${tier}`, hint: `${tier} meetings in a row`, tone: "rose" });
  if (stats.early_bird) out.push({ key: "early", label: "Early Bird", hint: "Checked in before a meeting started", tone: "emerald" });
  return out;
}

export function attendanceRate(stats: MemberStats | undefined | null) {
  if (!stats || stats.total_sessions === 0) return 0;
  return Math.round((stats.attended / stats.total_sessions) * 100);
}

export const SESSION_LABEL: Record<Session["session_type"], string> = {
  saturday: "Saturday meeting",
  monday: "Monday meeting",
  special: "Special session",
};

/** Readable placeholder name from an email, e.g. "now.madhu@x.com" -> "Now Madhu". */
export function nameFromEmail(email: string) {
  const local = (email.split("@")[0] ?? "").replace(/[0-9]+/g, " ").replace(/[._\-+]+/g, " ").trim();
  const name = local.split(/\s+/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1).toLowerCase()).join(" ");
  return name || email;
}

/** True while a member still has the placeholder name generated from their email. */
export function needsName(fullName: string, email: string) {
  return fullName.trim().toLowerCase() === nameFromEmail(email).toLowerCase() || fullName.includes("@");
}
