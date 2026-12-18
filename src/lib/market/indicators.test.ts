import { describe, expect, it } from "vitest";
import { ema, pctChange, rsi } from "./indicators";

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
