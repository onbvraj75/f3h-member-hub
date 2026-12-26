import { describe, expect, it } from "vitest";
import { byUrgency, compute, emptyPlan, healthChecks, healthScore, monthlyNeeded, monthsToClear, normalizePlan, parseAmount, shortInr } from "./calc";
import { samplePlan } from "./sample";

describe("amounts", () => {
  it("reads amounts the way people type them", () => {
    expect(["1,20,000", "₹5L", "2.5 cr", "40k", "-3 lakh", "", "12."].map(parseAmount)).toEqual([120000, 500000, 25000000, 40000, -300000, null, 12]);
    expect(["abc", "5x", "1-2", "."].map(parseAmount)).toEqual([undefined, undefined, undefined, undefined]);
  });
  it("shortens large amounts", () => {
    expect([shortInr(1250000), shortInr(-32000000), shortInr(4500)]).toEqual(["₹12.5 L", "−₹3.2 Cr", "₹4,500"]);
  });
});

describe("loans and goals", () => {
  it("monthly investing really reaches the target", () => {
    const m = monthlyNeeded(1_000_000, 100_000, 10, 60);
    let pot = 100_000;
    for (let i = 0; i < 60; i++) pot = pot * Math.pow(1.1, 1 / 12) + m;
    expect(pot).toBeCloseTo(1_000_000, 0);
    expect(monthlyNeeded(120_000, 0, 0, 12)).toBe(10_000);
    expect(monthlyNeeded(100, 200, 10, 12)).toBe(0);
  });
  it("months to clear a loan match a month-by-month count", () => {
    let left = 500_000, count = 0;
    while (left > 0) { left = left * (1 + 14 / 1200) - 15_000; count++; }
    expect(monthsToClear(500_000, 14, 15_000)).toBe(count);
    expect(monthsToClear(100_000, 24, 2_000)).toBeNull();
    expect(monthsToClear(1000, 0, 100)).toBe(10);
  });
});

describe("compute", () => {
  const r = compute(samplePlan());
  it("adds up the plan", () => {
    expect(r.in26).toBe(1_920_000);
    expect(r.left26).toBe(560_000);
    expect(r.netWorth).toBe(r.owned - 2_980_000);
    expect(r.spare).toBeCloseTo(r.income - r.needs - r.wants - r.emi - r.extra - r.investing);
  });
  it("finds the first year the investments pass the freedom number", () => {
    const hit = r.path.find((p) => p.year === r.freedomYear)!;
    const before = r.path.find((p) => p.year === r.freedomYear! - 1)!;
    expect(hit.corpus).toBeGreaterThanOrEqual(hit.needed);
    expect(before.corpus).toBeLessThan(before.needed);
  });
});

describe("health checks", () => {
  it("judges nothing on an empty plan", () => {
    const checks = healthChecks(emptyPlan());
    expect(new Set(checks.map((c) => c.status))).toEqual(new Set(["todo"]));
    expect(healthScore(checks)).toBeNull();
  });
  it("puts focus items first and gives each an action", () => {
    const sorted = byUrgency(healthChecks(samplePlan()));
    expect(sorted[0].status).toBe("focus");
    expect(sorted.filter((c) => c.status === "focus" || c.status === "improve").every((c) => c.action)).toBe(true);
    expect(sorted.filter((c) => c.status === "good").every((c) => !c.action)).toBe(true);
  });
  it("asks for no life cover when nobody depends on you", () => {
    const p = samplePlan();
    p.fields.p_depend = "No";
    expect(healthChecks(p).find((c) => c.key === "life")!.status).toBe("good");
  });
});

describe("normalizePlan", () => {
  it("drops unknown keys and wrong types, keeps cleared answers", () => {
    const p = normalizePlan({ fields: { b_salary: "x", b_sip: 5, nope: 1, f_return: null, rt_earn: 9, p_depend: "Maybe", pw_will: true }, rows: { goals: [{ name: "Car", target: 1, bad: 2 }, null], other: [] } });
    expect(p).toEqual({ fields: { b_sip: 5, f_return: null, pw_will: true }, rows: { goals: [{ name: "Car", target: 1 }] } });
    expect(normalizePlan(null)).toEqual(emptyPlan());
    expect(normalizePlan([])).toEqual(emptyPlan());
  });
});
