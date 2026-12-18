// NSE's list of every listed equity (symbol, company name, ISIN), cached a day.
// Used to match broker codes and ISINs (e.g. ICICI Direct's "RELIND") to NSE symbols during import.

export type Listing = { symbol: string; name: string; isin: string };

const URL = "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv";

/** Parses EQUITY_L.csv: SYMBOL, NAME OF COMPANY, SERIES, DATE OF LISTING, PAID UP VALUE, MARKET LOT, ISIN NUMBER, FACE VALUE. */
export function parseEquityList(csv: string): Listing[] {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const header = splitCsv(lines[0]).map((h) => h.trim().toUpperCase());
  const iSym = header.indexOf("SYMBOL");
  const iName = header.indexOf("NAME OF COMPANY");
  const iIsin = header.findIndex((h) => h.startsWith("ISIN"));
  if (iSym < 0 || iIsin < 0) return [];
  return lines.slice(1).map((l) => {
    const c = splitCsv(l);
    return { symbol: (c[iSym] ?? "").trim().toUpperCase(), name: (c[iName] ?? "").trim(), isin: (c[iIsin] ?? "").trim().toUpperCase() };
  }).filter((x) => x.symbol && x.isin);
}

function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

export async function loadListings(): Promise<Listing[]> {
  if (process.env.MARKET_DATA_FIXTURE === "1") return FIXTURE;
  try {
    const res = await fetch(URL, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; F3HMemberHub/1.0)", Accept: "text/csv,*/*" },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return [];
    return parseEquityList(await res.text());
  } catch {
    return [];
  }
}

/** "Reliance Industries Ltd." → "RELIANCEINDUSTRIES", for loose name matching. */
export const companyKey = (name: string) =>
  name.toUpperCase().replace(/&/g, "AND").replace(/\b(LIMITED|LTD|THE|INDIA|CO|COMPANY|CORPORATION|CORP)\b\.?/g, "").replace(/[^A-Z0-9]/g, "");

const FIXTURE: Listing[] = [
  { symbol: "RELIANCE", name: "Reliance Industries Limited", isin: "INE002A01018" },
  { symbol: "TCS", name: "Tata Consultancy Services Limited", isin: "INE467B01029" },
  { symbol: "HDFCBANK", name: "HDFC Bank Limited", isin: "INE040A01034" },
  { symbol: "INFY", name: "Infosys Limited", isin: "INE009A01021" },
  { symbol: "SBIN", name: "State Bank of India", isin: "INE062A01020" },
  { symbol: "ITC", name: "ITC Limited", isin: "INE154A01025" },
];
