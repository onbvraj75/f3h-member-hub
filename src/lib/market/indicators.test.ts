import { describe, expect, it } from "vitest";
import { completedWeekChange, ema, pctChange, rsi } from "./indicators";

describe("ema", () => {
  it("equals the price for a flat series", () => {
    expect(ema(Array(30).fill(100), 20)).toBeCloseTo(100);
  });
  it("is seeded with the SMA and then smooths", () => {
    // period 3: seed = (1+2+3)/3 = 2, k = 0.5 -> 4*0.5 + 2*0.5 = 3
    expect(ema([1, 2, 3, 4], 3)).toBeCloseTo(3);
  });
  it("needs at least `period` closes", () => {
    expect(ema([1, 2], 3)).toBeNull();
  });
});

describe("rsi", () => {
  it("is 100 when price only rises and 0 when it only falls", () => {
    const up = Array.from({ length: 30 }, (_, i) => 100 + i);
    expect(rsi(up)).toBe(100);
    expect(rsi([...up].reverse())).toBeCloseTo(0);
  });
  it("matches the classic Wilder textbook example", () => {
    // Wilder's sample data as used by StockCharts' RSI tutorial: first RSI ≈ 70.5 (70.46 unrounded)
    const c = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28];
    expect(rsi(c)).toBeCloseTo(70.46, 1);
  });
  it("needs period + 1 closes", () => {
    expect(rsi(Array(14).fill(1))).toBeNull();
  });
});

describe("pctChange", () => {
  it("compares against 5 sessions back", () => {
    expect(pctChange([100, 1, 1, 1, 1, 110])).toBeCloseTo(10);
    expect(pctChange([1, 2, 3])).toBeNull();
  });
});

describe("completed Mon–Fri week (IST)", () => {
  // Daily bars at 09:15 IST (03:45 UTC). Dec 2026: Mon 14 .. Fri 18, Mon 21 .. Thu 24 (25 = holiday), Mon 28.
  const bar = (d: string) => Date.parse(`${d}T03:45:00Z`) / 1000;
  const days = ["2026-12-11", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-28"];
  const ts = days.map(bar);
  const closes = [100, 100, 101, 102, 103, 110, 111, 112, 113, 121, 50];

  it("on a Monday uses last week, ignoring today's live price", () => {
    const now = Date.parse("2026-12-28T07:00:00Z"); // Mon 12:30 IST
    const w = completedWeekChange(closes, ts, now)!;
    expect(w.change).toBeCloseTo(10); // Thu 24 close 121 vs Fri 18 close 110
    expect(new Date(w.from).toISOString().slice(0, 10)).toBe("2026-12-21");
    expect(new Date(w.to).toISOString().slice(0, 10)).toBe("2026-12-24");
  });
  it("before Friday 8 PM IST still uses the previous week", () => {
    expect(completedWeekChange(closes, ts, Date.parse("2026-12-18T14:29:00Z"))).toBeNull(); // Fri 19:59 IST: week of 7 Dec has no earlier close
  });
  it("from Friday 8 PM IST switches to the week just ended", () => {
    expect(completedWeekChange(closes, ts, Date.parse("2026-12-18T14:30:00Z"))!.change).toBeCloseTo(10); // Fri 18 close 110 vs Fri 11 close 100
    expect(completedWeekChange(closes, ts, Date.parse("2026-12-19T19:00:00Z"))!.change).toBeCloseTo(10); // and through the weekend
  });
  it("switches on Friday 8 PM even when Friday is a holiday", () => {
    // Fri 25 Dec is a holiday; at 20:00 IST that day the week of 21–24 Dec takes over.
    const w = completedWeekChange(closes, ts, Date.parse("2026-12-25T14:30:00Z"))!;
    expect(new Date(w.to).toISOString().slice(0, 10)).toBe("2026-12-24");
  });
});
