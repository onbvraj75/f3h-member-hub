import { describe, expect, it } from "vitest";
import Papa from "papaparse";
import { cleanSymbol, combineFills, markDuplicates, parseDate, parseTradeRows, type ParseResult } from "./importer";
import { companyKey, parseEquityList } from "./listings";
import type { Entry } from "./engine";

const csv = (s: string) => Papa.parse<string[]>(s.trim(), { skipEmptyLines: true }).data;
const ok = (r: ParseResult | string) => {
  if (typeof r === "string") throw new Error(r);
  return r;
};

// Shaped like Zerodha Console's equity tradebook export.
const ZERODHA = `symbol,isin,trade_date,exchange,segment,series,trade_type,auction,quantity,price,trade_id,order_id,order_execution_time
RELIANCE,INE002A01018,2025-01-13,NSE,EQ,EQ,buy,false,10.000000,1250.50,1001,9001,2025-01-13T09:20:11
RELIANCE,INE002A01018,2025-01-13,NSE,EQ,EQ,buy,false,5.000000,1251.10,1002,9001,2025-01-13T09:20:12
TCS,INE467B01029,2025-02-03,BSE,EQ,A,sell,false,2.000000,4100.00,1003,9002,2025-02-03T11:00:00
NIFTY25FEBFUT,,2025-02-03,NFO,FO,,buy,false,75,23000,1004,9003,2025-02-03T11:00:00`;

// Shaped like a Groww order-history sheet: account details above the table, names and a value column.
const GROWW: unknown[][] = [
  ["Name", "Asha Rao"],
  ["Unique Client Code", "1234"],
  [],
  ["Stock name", "Symbol", "ISIN", "Type", "Quantity", "Value", "Exchange", "Exchange Order Id", "Execution date and time", "Order status"],
  ["HDFC BANK LTD", "HDFCBANK", "INE040A01034", "BUY", 20, 34000, "NSE", "X1", "14-03-2025 10:15 AM", "Executed"],
  ["INFOSYS LTD", "INFY", "INE009A01021", "SELL", 5, 9500, "NSE", "X2", "02-04-2025 02:01 PM", "Executed"],
  ["ITC LTD", "ITC", "INE154A01025", "BUY", 10, 4200, "NSE", "X3", "03-04-2025 09:30 AM", "Cancelled"],
];

// Shaped like an ICICI Direct equity transaction statement: broker codes, Action, ISIN, Indian dates.
const ICICI = `Date,Stock Symbol,ISIN,Action,Quantity,Price,Trade Value,Exchange,Segment
13-Jan-2025,RELIND,INE002A01018,Buy,4,1260.00,5040.00,NSE,Cash
20/01/2025,STABAN,INE062A01020,Sell,10,760.5,7605,BSE,Cash
,,,,,Total,12645,,`;

describe("broker files", () => {
  it("reads a Zerodha tradebook and skips F&O", () => {
    const r = ok(parseTradeRows(csv(ZERODHA), "other"));
    expect(r.broker).toBe("zerodha");
    expect(r.trades).toHaveLength(3);
    expect(r.trades[0]).toMatchObject({ date: "2025-01-13", side: "BUY", qty: 10, price: 1250.5, rawSymbol: "RELIANCE", isin: "INE002A01018", exchange: "NSE" });
    expect(r.trades[2]).toMatchObject({ side: "SELL", exchange: "BSE", rawSymbol: "TCS" });
    expect(r.skipped).toEqual([{ line: 5, reason: expect.stringMatching(/F&O/) }]);
  });

  it("combines part-fills into one trade at the average price", () => {
    const rows = combineFills(ok(parseTradeRows(csv(ZERODHA))).trades);
    const rel = rows.find((x) => x.rawSymbol === "RELIANCE")!;
    expect(rel.qty).toBe(15);
    expect(rel.price).toBeCloseTo((10 * 1250.5 + 5 * 1251.1) / 15, 3);
    expect(rel.lines).toEqual([2, 3]);
    expect(combineFills(ok(parseTradeRows(csv(ZERODHA))).trades, false)).toHaveLength(3);
  });

  it("reads a Groww sheet with header rows, price from value, and skips cancelled orders", () => {
    const r = ok(parseTradeRows(GROWW));
    expect(r.broker).toBe("groww");
    expect(r.trades).toHaveLength(2);
    expect(r.trades[0]).toMatchObject({ date: "2025-03-14", side: "BUY", qty: 20, price: 1700, rawSymbol: "HDFCBANK", name: "HDFC BANK LTD" });
    expect(r.trades[1]).toMatchObject({ date: "2025-04-02", side: "SELL", price: 1900 });
    expect(r.skipped[0].reason).toMatch(/cancelled/);
  });

  it("reads an ICICI Direct statement with broker codes and ignores the total line", () => {
    const r = ok(parseTradeRows(csv(ICICI), "icici"));
    expect(r.trades).toHaveLength(2);
    expect(r.trades[0]).toMatchObject({ date: "2025-01-13", rawSymbol: "RELIND", isin: "INE002A01018", side: "BUY" });
    expect(r.trades[1]).toMatchObject({ date: "2025-01-20", rawSymbol: "STABAN", exchange: "BSE", side: "SELL" });
  });

  it("explains files without a trade table", () => {
    expect(parseTradeRows([["Holding", "Qty"], ["X", 1]])).toMatch(/Couldn't find the trade table/);
  });
});

describe("helpers", () => {
  it("parses Indian and ISO dates", () => {
    expect(parseDate("2025-01-13")).toBe("2025-01-13");
    expect(parseDate("13/01/2025")).toBe("2025-01-13");
    expect(parseDate("13-01-2025 10:00")).toBe("2025-01-13");
    expect(parseDate("13-Jan-2025")).toBe("2025-01-13");
    expect(parseDate("13 Jan 2025, 10:15 AM")).toBe("2025-01-13");
    expect(parseDate("Jan 13, 2025")).toBe("2025-01-13");
    expect(parseDate(45670)).toBe("2025-01-13"); // Excel serial
    expect(parseDate(new Date(Date.UTC(2025, 0, 13)))).toBe("2025-01-13");
    expect(parseDate("31/02/2025")).toBeNull();
    expect(parseDate("hello")).toBeNull();
  });

  it("cleans symbols", () => {
    expect(cleanSymbol(" reliance-eq ")).toBe("RELIANCE");
    expect(cleanSymbol("NSE:TCS")).toBe("TCS");
    expect(cleanSymbol("infy.ns")).toBe("INFY");
  });

  it("flags trades already in the portfolio", () => {
    const rows = combineFills(ok(parseTradeRows(csv(ZERODHA))).trades).map((r) => ({ ...r, symbol: r.rawSymbol }));
    const existing: Entry[] = [{ id: "1", portfolio_id: "p", exchange: "NSE", symbol: "RELIANCE", entry_type: "BUY", trade_date: "2025-01-13", qty: 15, price: 1250, ratio_new: null, ratio_old: null, note: null, created_at: "" }];
    const marked = markDuplicates(rows, existing, "p");
    expect(marked.find((r) => r.rawSymbol === "RELIANCE")!.duplicate).toBe(true);
    expect(marked.find((r) => r.rawSymbol === "TCS")!.duplicate).toBe(false);
    expect(markDuplicates(rows, existing, "other").some((r) => r.duplicate)).toBe(false);
  });

  it("parses NSE's equity list and matches company names loosely", () => {
    const list = parseEquityList(`SYMBOL,NAME OF COMPANY, SERIES, DATE OF LISTING, PAID UP VALUE, MARKET LOT, ISIN NUMBER, FACE VALUE
RELIANCE,Reliance Industries Limited,EQ,29-NOV-1995,10,1,INE002A01018,10
M&M,"Mahindra & Mahindra Limited",EQ,17-NOV-1995,5,1,INE101A01026,5`);
    expect(list).toEqual([
      { symbol: "RELIANCE", name: "Reliance Industries Limited", isin: "INE002A01018" },
      { symbol: "M&M", name: "Mahindra & Mahindra Limited", isin: "INE101A01026" },
    ]);
    expect(companyKey("RELIANCE INDUSTRIES LTD.")).toBe(companyKey("Reliance Industries Limited"));
    expect(companyKey("Mahindra and Mahindra Ltd")).toBe(companyKey("Mahindra & Mahindra Limited"));
  });
});
