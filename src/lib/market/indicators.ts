// Technical indicators computed from daily closes (oldest first).

/** Exponential moving average of the last value, seeded with the simple average of the first `period` closes. */
export function ema(closes: number[], period: number): number | null {
  if (period <= 0 || closes.length < period) return null;
  const k = 2 / (period + 1);
  let value = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < closes.length; i++) value = closes[i] * k + value * (1 - k);
  return value;
}

/** Wilder's Relative Strength Index (the standard RSI shown by most charting sites). */
export function rsi(closes: number[], period = 14): number | null {
  if (closes.length < period + 1) return null;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(d, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-d, 0)) / period;
  }
  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  return 100 - 100 / (1 + avgGain / avgLoss);
}

/** Percent change of the last close against the close `sessions` trading days earlier (5 = one week). */
export function pctChange(closes: number[], sessions = 5): number | null {
  if (closes.length < sessions + 1) return null;
  const then = closes[closes.length - 1 - sessions];
  const now = closes[closes.length - 1];
  if (!then) return null;
  return ((now - then) / then) * 100;
}

// ---- Completed Monday–Friday week (IST) ----

const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

/** Midnight IST (as a UTC timestamp in ms) of the Monday of the week containing `ms`. */
export function istWeekMonday(ms: number): number {
  const ist = ms + IST_OFFSET_MS;
  const day = new Date(ist).getUTCDay(); // 0 = Sunday
  const midnight = Math.floor(ist / DAY_MS) * DAY_MS;
  return midnight - ((day + 6) % 7) * DAY_MS - IST_OFFSET_MS;
}

/** The new week's ranking goes live at this time every Friday (IST), after the 3:30 PM close. */
export const WEEK_SWITCH = { weekday: "Friday", hourIST: 20 } as const;

/**
 * Monday (IST midnight, UTC ms) of the week the ranking shows: from Friday 8:00 PM IST it is the
 * week just ending; before that it is the week before. Holds even when Friday is a market holiday.
 */
export function lastCompletedWeekMonday(now: number): number {
  const thisMonday = istWeekMonday(now);
  const switchAt = thisMonday + 4 * DAY_MS + WEEK_SWITCH.hourIST * 3_600_000;
  return now >= switchAt ? thisMonday : thisMonday - 7 * DAY_MS;
}

export type WeekChange = { change: number; from: number; to: number }; // from/to = first/last trading day (ms)

/**
 * % change over a completed Mon–Fri week: last close of that week against the last close before it.
 * `timestamps` are bar times in seconds (Yahoo), oldest first. Holidays are handled naturally.
 */
export function completedWeekChange(closes: number[], timestamps: number[], now: number = Date.now()): WeekChange | null {
  const start = lastCompletedWeekMonday(now);
  const end = start + 7 * DAY_MS;
  let first = -1;
  let last = -1;
  for (let i = 0; i < timestamps.length; i++) {
    const t = timestamps[i] * 1000;
    if (t >= start && t < end) {
      if (first < 0) first = i;
      last = i;
    }
  }
  if (first < 1 || last < 0) return null; // need a close before the week starts
  const before = closes[first - 1];
  if (!before) return null;
  return { change: ((closes[last] - before) / before) * 100, from: timestamps[first] * 1000, to: timestamps[last] * 1000 };
}
