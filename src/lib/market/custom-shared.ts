// Helpers safe to use in the browser and on the server.

export const OTHERS_ID = "others";
export const MAX_CUSTOM_STOCKS = 5;

/** NSE symbols look like RELIANCE, M&M, BAJAJ-AUTO. Users may paste "reliance.ns" or "NSE:TCS". */
export function normalizeSymbol(raw: string): string {
  return raw.trim().toUpperCase().replace(/^NSE:/, "").replace(/\.NS$/, "");
}
export const isValidSymbol = (s: string) => /^[A-Z0-9][A-Z0-9&-]{0,19}$/.test(s);
