// India has no daylight saving, so IST is a fixed UTC+05:30 offset.
export const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

/** Start of the F3H week (Monday 00:00 IST) containing `d`, as a UTC Date. */
export function weekStartIST(d: Date = new Date()): Date {
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const dow = (ist.getUTCDay() + 6) % 7; // Monday = 0
  const mondayIst = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - dow * DAY;
  return new Date(mondayIst - IST_OFFSET_MS);
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY);
}

/** Start of the calendar month (IST) containing `d`, as a UTC Date. */
export function monthStartIST(d: Date = new Date()): Date {
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - IST_OFFSET_MS);
}

export function nextMonthStartIST(d: Date = new Date()): Date {
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 1) - IST_OFFSET_MS);
}

/**
 * Next occurrence (strictly after `from`) of a weekday at a given IST time, as a UTC Date.
 * weekday: 0 = Sunday ... 6 = Saturday.
 */
export function nextWeekdayAtIST(weekday: number, hour: number, minute: number, from: Date = new Date()): Date {
  const ist = new Date(from.getTime() + IST_OFFSET_MS);
  const todayIst = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
  let delta = (weekday - ist.getUTCDay() + 7) % 7;
  let candidate = todayIst + delta * DAY + (hour * 60 + minute) * 60 * 1000 - IST_OFFSET_MS;
  if (candidate <= from.getTime()) candidate += 7 * DAY;
  return new Date(candidate);
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...opts });

export const formatDateTime = (iso: string | Date) =>
  fmt({ weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
export const formatDate = (iso: string | Date) => fmt({ day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
export const formatTime = (iso: string | Date) => fmt({ hour: "numeric", minute: "2-digit" }).format(new Date(iso));
export const formatWeekRange = (start: Date) =>
  `${fmt({ day: "numeric", month: "short" }).format(start)} – ${fmt({ day: "numeric", month: "short" }).format(addDays(start, 6))}`;

/** Value for an <input type="datetime-local"> showing IST wall time. */
export function toISTInputValue(d: Date): string {
  return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 16);
}
/** Parse an <input type="datetime-local"> value as IST wall time. */
export function fromISTInputValue(v: string): Date {
  return new Date(new Date(v + ":00Z").getTime() - IST_OFFSET_MS);
}

export function countdownParts(target: Date, now: Date = new Date()) {
  const ms = Math.max(0, target.getTime() - now.getTime());
  const s = Math.floor(ms / 1000);
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60, done: ms === 0 };
}
