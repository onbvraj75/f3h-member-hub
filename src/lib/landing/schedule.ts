import { CLASS_SCHEDULE } from "./content";

const IST_OFFSET_MIN = 5 * 60 + 30;

export interface ClassSlot {
  /** Class start as an absolute time. */
  start: Date;
  /** Class end (start + duration). */
  end: Date;
  /** True from the start until `lateJoinMin` minutes after it: the class is live and sign-ups still go to it. */
  live: boolean;
}

/**
 * The class a visitor signs up for right now: the coming one, or the one that is live and still
 * open for late joiners. Rolls to the next week `lateJoinMin` minutes after the start.
 */
export function upcomingClass(now: Date = new Date(), schedule = CLASS_SCHEDULE): ClassSlot {
  const { weekday, hourIST, minuteIST, durationMin, lateJoinMin } = schedule;
  // Midnight IST of "today", expressed in UTC.
  const istNow = new Date(now.getTime() + IST_OFFSET_MIN * 60_000);
  const dayStartUtc =
    Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()) - IST_OFFSET_MIN * 60_000;
  const daysAhead = (weekday - istNow.getUTCDay() + 7) % 7;
  let start = dayStartUtc + daysAhead * 86_400_000 + (hourIST * 60 + minuteIST) * 60_000;
  if (now.getTime() >= start + lateJoinMin * 60_000) start += 7 * 86_400_000;
  return {
    start: new Date(start),
    end: new Date(start + durationMin * 60_000),
    live: now.getTime() >= start,
  };
}

/** "Sunday, 27 December" in IST. */
export function formatClassDate(d: Date, locale = "en-IN"): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(d);
}

/** "11:00 AM IST". */
export function formatClassTime(d: Date): string {
  const t = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(d)
    .toUpperCase();
  return `${t} IST`;
}
