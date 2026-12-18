import { describe, expect, it } from "vitest";
import { buildPosition, buildPositions, sectorSummary, totals, validateStock, valuePositions, type Entry } from "./engine";

let n = 0;
function e(partial: Partial<Entry> & Pick<Entry, "entry_type" | "trade_date">): Entry {
  n += 1;
  return {
    id: `e${n}`,
    portfolio_id: "p1",
    exchange: "NSE",
    symbol: "ABC",
    qty: null,
    price: null,
    ratio_new: null,
    ratio_old: null,
    note: null,
    created_at: `2026-01-01T00:00:${String(n).padStart(2, "0")}Z`,
    ...partial,
  };
}

describe("FIFO positions", () => {
  it("averages buys and books FIFO profit on a partial sell", () => {
    const p = buildPosition([
      e({ entry_type: "BUY", trade_date: "2025-01-10", qty: 100, price: 500 }),
      e({ entry_type: "BUY", trade_date: "2025-06-05", qty: 50, price: 560 }),
      e({ entry_type: "SELL", trade_date: "2025-08-01", qty: 120, price: 600 }),
    ]);
    // FIFO: 100 @ 500 + 20 @ 560 sold
    expect(p.sells[0].cost).toBe(100 * 500 + 20 * 560);
    expect(p.realised).toBe(120 * 600 - (50000 + 11200));
    expect(p.qty).toBe(30);
    expect(p.avgCost).toBeCloseTo(560);
    expect(p.invested).toBeCloseTo(30 * 560);
  });

  it("spreads a 1:1 bonus over existing lots, keeping total cost", () => {
    const p = buildPosition([
      e({ entry_type: "BUY", trade_date: "2025-01-10", qty: 100, price: 500 }),
      e({ entry_type: "BUY", trade_date: "2025-06-05", qty: 50, price: 560 }),
      e({ entry_type: "BONUS", trade_date: "2025-09-01", ratio_new: 1, ratio_old: 1 }),
      e({ entry_type: "SELL", trade_date: "2026-03-20", qty: 250, price: 320 }),
    ]);
    // Lots after bonus: 200 @ 250, 100 @ 280. Sell 250 = 200 @ 250 + 50 @ 280.
    expect(p.realised).toBeCloseTo(250 * 320 - (200 * 250 + 50 * 280));
    expect(p.qty).toBe(50);
    expect(p.avgCost).toBeCloseTo(280);
  });

  it("handles a 1:5 split and a 1:2 bonus ratio", () => {
    const p = buildPosition([
      e({ entry_type: "OPENING", trade_date: "2024-04-01", qty: 10, price: 1000 }),
      e({ entry_type: "SPLIT", trade_date: "2024-05-01", ratio_new: 5, ratio_old: 1 }),
      e({ entry_type: "BONUS", trade_date: "2024-06-01", ratio_new: 1, ratio_old: 2 }),
    ]);
    expect(p.qty).toBe(75);
    expect(p.invested).toBeCloseTo(10000);
  });

  it("applies a bonus before a buy on the same day", () => {
    const p = buildPosition([
      e({ entry_type: "BUY", trade_date: "2025-01-01", qty: 10, price: 100 }),
      e({ entry_type: "BUY", trade_date: "2025-02-01", qty: 10, price: 100 }),
      e({ entry_type: "BONUS", trade_date: "2025-02-01", ratio_new: 1, ratio_old: 1 }),
    ]);
    expect(p.qty).toBe(30);
  });

  it("blocks selling more than held", () => {
    const entries = [
      e({ entry_type: "BUY", trade_date: "2025-01-10", qty: 10, price: 500 }),
      e({ entry_type: "SELL", trade_date: "2025-01-05", qty: 5, price: 520 }),
    ];
    expect(validateStock(entries)).toMatch(/held 0 ABC shares/);
    expect(validateStock([entries[0], e({ entry_type: "SELL", trade_date: "2025-02-01", qty: 11, price: 1 })])).toMatch(/can't sell 11/);
    expect(validateStock([entries[0]])).toBeNull();
  });

  it("keeps a fully sold stock with its realised profit", () => {
    const [p] = buildPositions([
      e({ entry_type: "BUY", trade_date: "2025-01-10", qty: 10, price: 100 }),
      e({ entry_type: "SELL", trade_date: "2025-02-10", qty: 10, price: 90 }),
    ]);
    expect(p.qty).toBe(0);
    expect(p.avgCost).toBe(0);
    expect(p.realised).toBe(-100);
  });
});

describe("summaries", () => {
  const entries = [
    e({ entry_type: "BUY", trade_date: "2025-01-10", qty: 10, price: 100, symbol: "AAA" }),
    e({ entry_type: "BUY", trade_date: "2025-01-10", qty: 10, price: 200, symbol: "BBB" }),
    e({ entry_type: "SELL", trade_date: "2025-03-10", qty: 5, price: 300, symbol: "BBB" }),
    e({ entry_type: "BUY", trade_date: "2025-01-10", qty: 4, price: 50, symbol: "CCC" }),
    e({ entry_type: "SELL", trade_date: "2025-03-10", qty: 4, price: 40, symbol: "CCC" }),
  ];
  const quotes = new Map([
    ["NSE:AAA", { price: 150, prevClose: 140 }],
    ["NSE:BBB", { price: 180, prevClose: 200 }],
  ]);
  const rows = valuePositions(buildPositions(entries), quotes, (s) => (s === "AAA" ? "IT" : "Bank"));

  it("values holdings and computes weights", () => {
    const a = rows.find((r) => r.symbol === "AAA")!;
    expect(a.value).toBe(1500);
    expect(a.unrealised).toBe(500);
    expect(a.unrealisedPct).toBe(50);
    expect(a.dayChange).toBe(100);
    expect(a.weight).toBeCloseTo((1500 / 2400) * 100);
  });

  it("totals the portfolio", () => {
    const t = totals(rows);
    expect(t.invested).toBe(1000 + 1000);
    expect(t.value).toBe(2400);
    expect(t.unrealised).toBe(500 - 100);
    expect(t.realised).toBe(500 - 40);
    expect(t.dayChange).toBe(100 - 100);
    // basis = 2000 held + 1000 (BBB sold) + 200 (CCC sold)
    expect(t.returnPct).toBeCloseTo(((860) / 3200) * 100);
    expect(t.priced).toBe(true);
  });

  it("rolls up by sector, including closed positions' profit", () => {
    const s = sectorSummary(rows);
    const bank = s.find((x) => x.sector === "Bank")!;
    expect(bank.stocks).toBe(1);
    expect(bank.value).toBe(900);
    expect(bank.realised).toBe(500 - 40);
    expect(s.reduce((a, x) => a + x.weight, 0)).toBeCloseTo(100);
  });

  it("falls back to cost when a price is missing", () => {
    const t = totals(valuePositions(buildPositions(entries), new Map(), () => "X"));
    expect(t.priced).toBe(false);
    expect(t.value).toBe(t.invested);
  });
});
