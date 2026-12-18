import { describe, expect, it } from "vitest";
import { parseConstituentCsv, screenChecks, volumeRatio } from "./screen";

describe("volumeRatio", () => {
  it("compares the latest session with the 20 before it", () => {
    expect(volumeRatio([...Array(20).fill(100), 250])).toBeCloseTo(2.5);
    // older sessions beyond the lookback are ignored
    expect(volumeRatio([9999, ...Array(20).fill(100), 150])).toBeCloseTo(1.5);
    expect(volumeRatio(Array(10).fill(100))).toBeNull();
  });
});

describe("screenChecks", () => {
  const base = { price: 110, rsi14: 70, ema20: 105, ema100: 95, volRatio: 1.8 };
  it("passes only when all four conditions hold", () => {
    expect(screenChecks(base).all).toBe(true);
    expect(screenChecks({ ...base, rsi14: 65 }).all).toBe(false); // must be above 65
    expect(screenChecks({ ...base, ema20: 111 }).all).toBe(false);
    expect(screenChecks({ ...base, ema100: 120 }).all).toBe(false);
    expect(screenChecks({ ...base, volRatio: 1.49 }).all).toBe(false);
    expect(screenChecks({ ...base, volRatio: 1.5 }).volume).toBe(true);
    expect(screenChecks({ ...base, rsi14: null }).rsi).toBe(false);
  });
});

describe("parseConstituentCsv", () => {
  it("reads the Symbol column of a niftyindices file", () => {
    const csv = "Company Name,Industry,Symbol,Series,ISIN Code\r\nHDFC Bank Ltd.,Financial Services,HDFCBANK,EQ,INE040A01034\r\nMahindra & Mahindra Ltd.,Automobile,M&M,EQ,INE101A01026\r\n";
    expect(parseConstituentCsv(csv)).toEqual(["HDFCBANK", "M&M"]);
    expect(parseConstituentCsv("<html>blocked</html>")).toEqual([]);
  });
});
