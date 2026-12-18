import { describe, expect, it } from "vitest";
import { SECTORS } from "./sectors";

describe("sector list", () => {
  it("covers 20 NSE sectors with unique ids and valid fallback symbols", () => {
    expect(SECTORS).toHaveLength(20);
    expect(new Set(SECTORS.map((s) => s.id)).size).toBe(20);
    for (const s of SECTORS) {
      expect(s.stocks.length).toBeGreaterThanOrEqual(10);
      expect(new Set(s.stocks).size).toBe(s.stocks.length);
      for (const sym of s.stocks) expect(sym).toMatch(/^[A-Z0-9][A-Z0-9&-]{0,19}$/);
    }
  });
});
