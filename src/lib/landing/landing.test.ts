import { describe, expect, it } from "vitest";
import { pickHeadline, HEADLINES } from "./content";
import { enrolWithGraphy } from "./graphy";
import { normalizePhone, parseRegistration, validateRegistration } from "./register";
import { formatClassDate, formatClassTime, upcomingClass } from "./schedule";

const SUNDAY_11 = { weekday: 0, hourIST: 11, minuteIST: 0, durationMin: 90, lateJoinMin: 30 } as const;

describe("upcomingClass (Sunday 11:00 IST)", () => {
  it("on a Wednesday picks the coming Sunday", () => {
    const s = upcomingClass(new Date("2026-12-23T06:00:00Z"), SUNDAY_11); // Wed 11:30 IST
    expect(s.start.toISOString()).toBe("2026-12-27T05:30:00.000Z");
    expect(s.live).toBe(false);
  });
  it("on Sunday morning before class picks today", () => {
    const s = upcomingClass(new Date("2026-12-20T03:00:00Z"), SUNDAY_11); // Sun 08:30 IST
    expect(s.start.toISOString()).toBe("2026-12-20T05:30:00.000Z");
  });
  it("stays on today's class for 30 minutes after the start, marked live", () => {
    const s = upcomingClass(new Date("2026-12-20T05:50:00Z"), SUNDAY_11); // Sun 11:20 IST
    expect(s.start.toISOString()).toBe("2026-12-20T05:30:00.000Z");
    expect(s.live).toBe(true);
  });
  it("rolls to next Sunday once late joining closes", () => {
    const s = upcomingClass(new Date("2026-12-20T06:00:00Z"), SUNDAY_11); // Sun 11:30 IST
    expect(s.start.toISOString()).toBe("2026-12-27T05:30:00.000Z");
  });
  it("Saturday late night UTC that is already Sunday in India", () => {
    const s = upcomingClass(new Date("2026-12-19T19:00:00Z"), SUNDAY_11); // Sun 00:30 IST
    expect(s.start.toISOString()).toBe("2026-12-20T05:30:00.000Z");
  });
  it("formats date and time in IST", () => {
    const d = new Date("2026-12-27T05:30:00Z");
    expect(formatClassDate(d)).toMatch(/Sunday.*27.*December/);
    expect(formatClassTime(d)).toBe("11:00 AM IST");
  });
});

describe("registration validation", () => {
  it("normalizes Indian numbers", () => {
    expect(normalizePhone("+91 98765-43210")).toBe("9876543210");
    expect(normalizePhone("09876543210")).toBe("9876543210");
    expect(normalizePhone("919876543210")).toBe("9876543210");
  });
  it("flags each bad field", () => {
    const e = validateRegistration({ name: "A", email: "x@", phone: "12345", consent: false });
    expect(Object.keys(e).sort()).toEqual(["consent", "email", "name", "phone"]);
  });
  it("accepts a good sign-up and cleans it", () => {
    const r = parseRegistration({
      name: "  Lakshmi   Devi ",
      email: "Lakshmi@Gmail.com ",
      phone: "+91 98765 43210",
      consent: true,
      eventId: "abc12345-xyz",
      utm: { utm_source: "fb", evil: "x" },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toMatchObject({ name: "Lakshmi Devi", email: "lakshmi@gmail.com", phone: "9876543210", eventId: "abc12345-xyz" });
    expect(r.value.utm).toEqual({ utm_source: "fb" });
  });
  it("replaces a malformed event id", () => {
    const r = parseRegistration({ name: "Ravi", email: "r@x.in", phone: "9876543210", consent: true, eventId: "<script>" });
    expect(r.ok && r.value.eventId).toMatch(/^[0-9a-f-]{36}$/);
  });
  it("rejects a non-object body", () => {
    expect(parseRegistration(null).ok).toBe(false);
  });
});

describe("headline variants", () => {
  it("falls back to the default plan headline", () => {
    expect(pickHeadline(undefined)).toBe(HEADLINES.plan);
    expect(pickHeadline("nope")).toBe(HEADLINES.plan);
    expect(pickHeadline("RETIRE")).toBe(HEADLINES.retire);
  });
  it("never uses words Meta treats as investment promotion", () => {
    const banned = /stock|share|market|invest|fund|\bsip\b|portfolio|return|trading|profit|wealth|crore|స్టాక్|పెట్టుబడి|షేర్|మార్కెట్|రాబడి/i;
    for (const h of Object.values(HEADLINES)) expect(`${h.before}${h.highlight}${h.after} ${h.sub}`).not.toMatch(banned);
  });
});

describe("enrolWithGraphy", () => {
  const creds = { mid: "MID123", key: "SECRETKEY" };
  const learner = { email: "a@b.in", name: "A B", phone: "9876543210", productId: "p1" };
  const reply = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

  it("enrols with the +91 mobile and no countryCode", async () => {
    const calls: { url: string; body: string }[] = [];
    const out = await enrolWithGraphy(creds, learner, async (url, init) => {
      calls.push({ url, body: String(init.body) });
      return reply({ status: "success" });
    });
    expect(out).toEqual({ status: "enrolled", error: null });
    expect(calls.map((c) => c.url.split("/").pop())).toEqual(["learners", "assign"]);
    const assign = new URLSearchParams(calls[1].body);
    expect(assign.get("phone")).toBe("+919876543210");
    expect(assign.has("countryCode")).toBe(false);
  });
  it("treats an already-assigned course as enrolled", async () => {
    const out = await enrolWithGraphy(creds, learner, async (url) =>
      url.endsWith("/assign")
        ? reply({ error: { code: 19, message: "Course is already assigned to user" } })
        : reply({ error: { code: 25, message: "This mobile number is already registered." } }),
    );
    expect(out.status).toBe("already_enrolled");
  });
  it("reports failures without leaking the key", async () => {
    const out = await enrolWithGraphy(creds, learner, async () => reply({ error: { message: "bad key SECRETKEY for MID123" } }));
    expect(out.status).toBe("failed");
    expect(out.error).not.toContain("SECRETKEY");
    expect(out.error).not.toContain("MID123");
  });
});
