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
