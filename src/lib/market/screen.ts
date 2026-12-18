// The breakout screen: momentum (RSI), trend (price above both EMAs) and a volume surge.

export const SCREEN = {
  rsiAbove: 65,
  volumeMultiple: 1.5, // latest session volume vs the average of the 20 sessions before it
  volumeLookback: 20,
} as const;

export const SCREEN_LABEL = `RSI(14) above ${SCREEN.rsiAbove} · price above 20D and 100D EMA · volume at least ${SCREEN.volumeMultiple}× its ${SCREEN.volumeLookback}-day average`;

/** Latest volume divided by the average of the `lookback` sessions before it. */
export function volumeRatio(volumes: number[], lookback: number = SCREEN.volumeLookback): number | null {
  if (volumes.length < lookback + 1) return null;
  const prior = volumes.slice(-lookback - 1, -1);
  const avg = prior.reduce((a, b) => a + b, 0) / lookback;
  if (!avg) return null;
  return volumes[volumes.length - 1] / avg;
}

export type ScreenInput = { price: number; rsi14: number | null; ema20: number | null; ema100: number | null; volRatio: number | null };
export type ScreenChecks = { rsi: boolean; ema20: boolean; ema100: boolean; volume: boolean; all: boolean };

export function screenChecks(s: ScreenInput): ScreenChecks {
  const rsi = s.rsi14 !== null && s.rsi14 > SCREEN.rsiAbove;
  const ema20 = s.ema20 !== null && s.price > s.ema20;
  const ema100 = s.ema100 !== null && s.price > s.ema100;
  const volume = s.volRatio !== null && s.volRatio >= SCREEN.volumeMultiple;
  return { rsi, ema20, ema100, volume, all: rsi && ema20 && ema100 && volume };
}

/** Reads the "Symbol" column of a niftyindices.com constituent CSV. */
export function parseConstituentCsv(csv: string): string[] {
  const lines = csv.trim().split(/\r?\n/);
  const header = (lines.shift() ?? "").split(",").map((h) => h.trim().toLowerCase());
  const col = header.indexOf("symbol");
  if (col < 0) return [];
  return lines
    .map((l) => (l.split(",")[col] ?? "").trim().replace(/^"|"$/g, "").toUpperCase())
    .filter((s) => /^[A-Z0-9][A-Z0-9&-]{0,19}$/.test(s));
}
