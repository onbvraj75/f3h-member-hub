import { describe, expect, it } from "vitest";
import { badgesFor, featuredSession, sessionPhase, initials, attendanceRate, nameFromEmail, needsName } from "./hub";
import type { Session } from "./types";

const mk = (id: string, startMin: number): Session => {
  const now = Date.parse("2026-12-05T13:30:00Z");
  const start = now + startMin * 60_000;
  return {
    id, title: id, session_type: "saturday", points: 250,
    starts_at: new Date(start).toISOString(), ends_at: new Date(start + 90 * 60_000).toISOString(),
    checkin_opens_at: new Date(start - 10 * 60_000).toISOString(), checkin_closes_at: new Date(start + 30 * 60_000).toISOString(),
  };
};
const NOW = new Date("2026-12-05T13:30:00Z");

describe("session phases", () => {
  it("open from 10 min before to 30 min after start", () => {
    expect(sessionPhase(mk("a", 11), NOW)).toBe("upcoming");
    expect(sessionPhase(mk("a", 9), NOW)).toBe("open");
    expect(sessionPhase(mk("a", -29), NOW)).toBe("open");
    expect(sessionPhase(mk("a", -31), NOW)).toBe("closed");
  });
  it("features the open session over the next upcoming", () => {
    expect(featuredSession([mk("later", 3000), mk("live", -5)], NOW)?.id).toBe("live");
    expect(featuredSession([mk("later", 3000), mk("soon", 60), mk("old", -500)], NOW)?.id).toBe("soon");
    expect(featuredSession([mk("old", -500)], NOW)).toBeNull();
  });
});

describe("badges and helpers", () => {
  const base = { member_id: "m", total_sessions: 10, attended: 9, current_streak: 5, best_streak: 9, perfect_weeks: 2, early_bird: true, total_points: 1800 };
  it("awards the highest streak tier reached", () => {
    expect(badgesFor(base).map((b) => b.label)).toEqual(["Perfect Week ×2", "Streak 8", "Early Bird"]);
    expect(badgesFor({ ...base, best_streak: 3, perfect_weeks: 0, early_bird: false })).toEqual([]);
  });
  it("initials and rate", () => {
    expect(initials("asha  rao kumar")).toBe("AR");
    expect(attendanceRate(base)).toBe(90);
    expect(attendanceRate({ ...base, total_sessions: 0 })).toBe(0);
  });
});

describe("placeholder names", () => {
  it("builds and detects them", () => {
    expect(nameFromEmail("duggirala.prabhakar@gmail.com")).toBe("Duggirala Prabhakar");
    expect(needsName("Duggirala Prabhakar", "duggirala.prabhakar@gmail.com")).toBe(true);
    expect(needsName("D. Prabhakar", "duggirala.prabhakar@gmail.com")).toBe(false);
  });
});
