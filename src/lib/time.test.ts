import { describe, expect, it } from "vitest";
import { weekStartIST, nextWeekdayAtIST, monthStartIST, toISTInputValue, fromISTInputValue } from "./time";

describe("IST week boundaries", () => {
  it("Monday 00:30 IST belongs to the week starting that Monday", () => {
    const d = new Date("2026-11-30T19:00:00Z"); // Tue 01 Dec 00:30 IST
    expect(weekStartIST(d).toISOString()).toBe("2026-11-29T18:30:00.000Z"); // Mon 30 Nov 00:00 IST
  });
  it("Sunday 23:59 IST still belongs to the previous Monday's week", () => {
    const d = new Date("2026-12-06T18:29:00Z"); // Sun 06 Dec 23:59 IST
    expect(weekStartIST(d).toISOString()).toBe("2026-11-29T18:30:00.000Z");
  });
  it("Monday 00:00 IST starts a new week", () => {
    const d = new Date("2026-12-06T18:30:00Z"); // Mon 07 Dec 00:00 IST
    expect(weekStartIST(d).toISOString()).toBe("2026-12-06T18:30:00.000Z");
  });
  it("month start in IST", () => {
    expect(monthStartIST(new Date("2026-11-30T19:00:00Z")).toISOString()).toBe("2026-11-30T18:30:00.000Z");
  });
});

describe("nextWeekdayAtIST", () => {
  it("finds the coming Saturday 7 PM IST", () => {
    const from = new Date("2026-12-02T11:00:00Z"); // Wed
    expect(nextWeekdayAtIST(6, 19, 0, from).toISOString()).toBe("2026-12-05T13:30:00.000Z");
  });
  it("skips to next week when today's slot has passed", () => {
    const from = new Date("2026-12-05T14:00:00Z"); // Sat 19:30 IST
    expect(nextWeekdayAtIST(6, 19, 0, from).toISOString()).toBe("2026-12-12T13:30:00.000Z");
  });
});

describe("datetime-local round trip", () => {
  it("shows and parses IST wall time", () => {
    const d = new Date("2026-12-05T13:30:00Z");
    expect(toISTInputValue(d)).toBe("2026-12-05T19:00");
    expect(fromISTInputValue("2026-12-05T19:00").toISOString()).toBe(d.toISOString());
  });
});
