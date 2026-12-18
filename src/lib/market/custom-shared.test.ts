import { describe, expect, it } from "vitest";
import { isValidSymbol, normalizeSymbol } from "./custom-shared";

describe("NSE symbol input", () => {
  it("normalizes what admins paste", () => {
    expect(normalizeSymbol("  reliance.ns ")).toBe("RELIANCE");
    expect(normalizeSymbol("NSE:tcs")).toBe("TCS");
    expect(normalizeSymbol("m&m")).toBe("M&M");
  });
  it("accepts real symbol shapes and rejects junk", () => {
    for (const s of ["RELIANCE", "M&M", "BAJAJ-AUTO", "3MINDIA"]) expect(isValidSymbol(s)).toBe(true);
    for (const s of ["", "TATA MOTORS", "-ABC", "A/B", "X".repeat(21)]) expect(isValidSymbol(s)).toBe(false);
  });
});
