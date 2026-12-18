import { constituents } from "@/lib/market/data";
import { SECTORS } from "@/lib/market/sectors";

// A stock can sit in several Nifty indices (HDFCBANK is in Bank, Private Bank and Financial Services).
// It is shown under the first match in this list, most specific first. Stocks in none are "Others".
const PRIORITY = [
  "it", "auto", "pharma", "fmcg", "metal", "realty", "media", "defence", "chemicals", "consdur",
  "psubank", "pvtbank", "bank", "capmkt", "finexbank", "finserv", "oilgas", "healthcare", "energy", "infra",
];

export const OTHERS_SECTOR = "Others";
const label = (name: string) => name.replace(/^Nifty\s+/, "");

/** Builds symbol → sector name from the official Nifty constituent lists (cached a day). */
export async function loadSectorLookup(): Promise<(symbol: string) => string> {
  const ordered = PRIORITY.map((id) => SECTORS.find((s) => s.id === id)).filter((s) => s !== undefined);
  for (const s of SECTORS) if (!ordered.includes(s)) ordered.push(s);
  const lists = await Promise.all(ordered.map((s) => constituents(s).catch(() => s.stocks)));
  const map = new Map<string, string>();
  ordered.forEach((s, i) => {
    for (const sym of lists[i]) if (!map.has(sym)) map.set(sym, label(s.name));
  });
  return (symbol) => map.get(symbol) ?? OTHERS_SECTOR;
}
