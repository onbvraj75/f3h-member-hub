import { describe, expect, it } from "vitest";
import { MAX_POINTS } from "./config";
import { addDaysIso, habitRates, isMonday, istDay, levelFor, marketDays, scoreWeek, streak, weekOf } from "./score";

const MON = "2026-12-14";

describe("habit dates", () => {
  it("uses India dates and Monday weeks", () => {
    // 2026-12-20 20:00 UTC is Monday 21 Dec 01:30 in India.
    expect(istDay(new Date("2026-12-20T20:00:00Z"))).toBe("2026-12-21");
    expect(weekOf(new Date("2026-12-20T20:00:00Z"))).toBe("2026-12-21");
    expect(weekOf(new Date("2026-12-20T18:00:00Z"))).toBe(MON);
    expect(isMonday(MON)).toBe(true);
    expect(isMonday("2026-12-15")).toBe(false);
    expect(isMonday("nonsense")).toBe(false);
    expect(marketDays(MON)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"]);
    expect(addDaysIso("2026-12-28", 7)).toBe("2027-01-04");
  });
});

describe("scoreWeek", () => {
  it("is 200 for a perfect week", () => {
    const daily = ["follow_plan", "log_trades", "learn_20", "risk_rules", "limit_screen"].flatMap((k) => marketDays(MON).map((day) => ({ habit_key: k, day })));
    const weekly = ["portfolio_review", "deep_dive", "invest_savings"].map((k) => ({ habit_key: k, day: MON }));
    const s = scoreWeek([...daily, ...weekly], MON, true);
    expect(MAX_POINTS).toBe(200);
    expect(s.points).toBe(200);
    expect(s.share).toBe(1);
    expect(levelFor(s.share).label).toBe("Disciplined investor");
  });

  it("ignores ticks from other weeks, weekends, wrong days and unknown habits", () => {
    const s = scoreWeek(
      [
        { habit_key: "follow_plan", day: MON }, // 4
        { habit_key: "follow_plan", day: "2026-12-19" }, // Saturday
        { habit_key: "follow_plan", day: "2026-12-21" }, // next week
        { habit_key: "deep_dive", day: MON }, // 20
        { habit_key: "deep_dive", day: "2026-12-15" }, // weekly on a Tuesday
        { habit_key: "made_up", day: MON },
      ],
      MON,
      false,
    );
    expect(s.points).toBe(24);
    expect(levelFor(s.share).label).toBe("Getting started");
  });
});

describe("streak", () => {
  it("counts back from last week while this week is unfinished", () => {
    const m = new Map([["2026-12-14", 50], ["2026-12-07", 130], ["2026-11-30", 180], ["2026-11-23", 100]]);
    expect(streak(m, "2026-12-14")).toBe(2);
  });
  it("includes this week once it reaches the bar", () => {
    const m = new Map([["2026-12-14", 120], ["2026-12-07", 130]]);
    expect(streak(m, "2026-12-14")).toBe(2);
  });
  it("is zero with no history", () => {
    expect(streak(new Map(), MON)).toBe(0);
  });
});

describe("habitRates", () => {
  it("shares of chances over the weeks given", () => {
    const r = habitRates(
      [
        { habit_key: "learn_20", day: "2026-12-14" },
        { habit_key: "learn_20", day: "2026-12-08" },
        { habit_key: "deep_dive", day: "2026-12-07" },
        { habit_key: "learn_20", day: "2026-11-30" }, // outside the two weeks
      ],
      ["2026-12-14", "2026-12-07"],
    );
    expect(r.get("learn_20")).toBeCloseTo(0.2);
    expect(r.get("deep_dive")).toBeCloseTo(0.5);
    expect(r.get("follow_plan")).toBe(0);
  });
});
