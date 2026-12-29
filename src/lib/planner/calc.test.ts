import { describe, expect, it } from "vitest";
import { HOW } from "./config";
import { calendar, compute, emptyPlan, grow, missing, normalizePlan, parseAmount, pct, planLines, returnNeeded, shortInr, tabDone } from "./calc";
import { samplePlan } from "./sample";

describe("amounts", () => {
  it("reads amounts the way people type them", () => {
    expect(["1,20,000", "₹5L", "2.5 cr", "40k", "-3 lakh", "", "12."].map(parseAmount)).toEqual([120000, 500000, 25000000, 40000, -300000, null, 12]);
    expect(["abc", "5x", "1-2", "."].map(parseAmount)).toEqual([undefined, undefined, undefined, undefined]);
  });
  it("writes amounts and percentages", () => {
    expect([shortInr(1250000), shortInr(-32000000), shortInr(4500), pct(-0.2431), pct(0), pct(null)]).toEqual(["₹12.5 L", "−₹3.2 Cr", "₹4,500", "−24.3%", "0%", "—"]);
  });
});

describe("growth", () => {
  it("matches a month-by-month count", () => {
    let pot = 500_000;
    for (let i = 0; i < 24; i++) pot = pot * Math.pow(1.12, 1 / 12) + 10_000;
    expect(grow(500_000, 10_000, 0.12, 24)).toBeCloseTo(pot, 2);
    expect(grow(1000, 100, 0, 12)).toBe(2200);
  });
  it("finds the return that reaches the goal", () => {
    const need = returnNeeded(500_000, 10_000, 2_000_000, 60)!;
    expect(grow(500_000, 10_000, need, 60)).toBeCloseTo(2_000_000, 0);
    expect(returnNeeded(500_000, 10_000, 600_000, 60)).toBe(0);
    expect(returnNeeded(0, 0, 100, 12)).toBeNull();
    expect(returnNeeded(1, 0, 1e9, 12)).toBeNull();
  });
});

describe("compute", () => {
  it("works out last year's return, counting added money for half the year", () => {
    const r = compute(samplePlan());
    expect(r.gain).toBe(260_000);
    expect(r.past).toBeCloseTo(260_000 / 2_020_000);
    const p = samplePlan();
    p.fields.how = HOW.know;
    p.fields.known = -8;
    expect(compute(p).past).toBe(-0.08);
    p.fields.how = HOW.first;
    expect(compute(p).past).toBeNull();
  });
  it("adds up the year's money flow", () => {
    const r = compute(samplePlan());
    expect(r.left).toBe(1_800_000 - 960_000 - 228_000 - 360_000 - 115_000 - 36_000);
  });
  it("closing the gap with the extra amount really reaches the goal", () => {
    const r = compute(samplePlan());
    expect(r.planned).toBeCloseTo(0.129);
    expect(r.gap).toBeGreaterThan(0);
    expect(grow(r.now, r.invest + r.extra, r.planned!, r.months)).toBeCloseTo(r.goal, 0);
    expect(grow(r.now, r.invest, r.planned!, (r.until! - 2026) * 12)).toBeGreaterThanOrEqual(r.goal);
    expect(grow(r.now, r.invest, r.planned!, (r.until! - 2027) * 12)).toBeLessThan(r.goal);
  });
  it("names the strongest trait, the one to watch and the lowest systems", () => {
    const r = compute(samplePlan());
    expect([r.strongest!.trait, r.watch!.trait, r.lowest]).toEqual(["Conviction", "Patience", ["Six Engine scoring", "Buying in stages"]]);
  });
  it("counts review hours only for reviews in the plan", () => {
    expect(compute(emptyPlan()).hours).toBe(126);
    expect(compute(samplePlan()).hours).toBe(125);
  });
});

describe("my plan", () => {
  it("puts reviews, dates and spends in the right month", () => {
    const c = calendar(samplePlan());
    expect(c[3].reviews).toEqual(["Long-term portfolio (LTPF) review", "Tax planning", "Study group"]);
    expect(c[9]).toEqual({ month: "Oct", reviews: ["Long-term portfolio (LTPF) review", "Study group"], dates: ["Family trip (9 Oct, 6 days)"], spends: ["Family trip: ₹90,000"] });
    expect(c[2].reviews).toContain("Quarterly check-in");
  });
  it("lists what is missing and marks finished tabs", () => {
    expect(missing(samplePlan())).toEqual([]);
    expect(missing(emptyPlan())).toHaveLength(10);
    expect([tabDone(samplePlan(), "focus"), tabDone(emptyPlan(), "focus")]).toEqual([true, false]);
  });
  it("leaves the top area out of the other areas", () => {
    const lines = Object.fromEntries(planLines(samplePlan()).map((x) => [x.label, x.lines]));
    expect(lines["Top life area"]).toEqual(["Health: Walk 30 minutes a day"]);
    expect(lines["Other areas"]).toHaveLength(3);
    expect(lines["I will not"]).toHaveLength(3);
  });
});

describe("normalizePlan", () => {
  it("drops unknown keys and wrong types, keeps cleared answers", () => {
    const p = normalizePlan({
      fields: { income: "x", invest: 5, nope: 1, core: null, sys_size: 9, how: "Maybe", rv_core: false, wont: ["Buy on tips", "zzz"], goal: -4, eq_added: -4 },
      rows: { spends: [{ what: "Car", amount: 1, bad: 2 }, null], other: [] },
    });
    expect(p).toEqual({ fields: { invest: 5, core: null, rv_core: false, wont: ["Buy on tips"], eq_added: -4 }, rows: { spends: [{ what: "Car", amount: 1 }] } });
    expect(normalizePlan(null)).toEqual(emptyPlan());
    expect(normalizePlan([])).toEqual(emptyPlan());
  });
});
