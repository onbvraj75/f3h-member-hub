// Trading journal calculations. Pure functions, safe in the browser and on the server.
// Members enter events (BUY, SELL, BONUS, SPLIT, OPENING); holdings and profit are rebuilt from them.
// Profit on a SELL uses FIFO: the oldest shares still held are treated as sold first.

export type EntryType = "BUY" | "SELL" | "BONUS" | "SPLIT" | "OPENING";
export type Exchange = "NSE" | "BSE";

export type Entry = {
  id: string;
  portfolio_id: string;
  exchange: Exchange;
  symbol: string;
  entry_type: EntryType;
  trade_date: string; // YYYY-MM-DD
  qty: number | null;
  price: number | null;
  ratio_new: number | null;
  ratio_old: number | null;
  note: string | null;
  created_at: string;
};

export type Lot = { entryId: string; date: string; qty: number; costPerShare: number };

export type SellResult = { entryId: string; date: string; qty: number; proceeds: number; cost: number; pnl: number };

export type Position = {
  key: string; // "NSE:RELIANCE"
  exchange: Exchange;
  symbol: string;
  qty: number; // shares held now
  invested: number; // cost of shares held now
  avgCost: number; // invested ÷ qty (0 when nothing is held)
  realised: number; // profit booked on sells
  soldCost: number; // cost of the shares that were sold
  lots: Lot[];
  sells: SellResult[];
  entries: Entry[];
};

export class JournalError extends Error {
  constructor(message: string, public entryId?: string) {
    super(message);
  }
}

const EPS = 1e-6;
export const positionKey = (exchange: string, symbol: string) => `${exchange}:${symbol}`;
const round4 = (n: number) => Math.round(n * 1e4) / 1e4;

// On one date: corporate actions first (they apply to shares held before that day),
// then openings and buys, then sells. Ties keep the order the member entered them.
const DAY_ORDER: Record<EntryType, number> = { BONUS: 0, SPLIT: 0, OPENING: 1, BUY: 2, SELL: 3 };

export function sortEntries(entries: Entry[]): Entry[] {
  return [...entries].sort(
    (a, b) =>
      a.trade_date.localeCompare(b.trade_date) ||
      DAY_ORDER[a.entry_type] - DAY_ORDER[b.entry_type] ||
      a.created_at.localeCompare(b.created_at) ||
      a.id.localeCompare(b.id),
  );
}

/** Bonus a:b = a new shares for every b held. Split a:b = b shares become a. Both multiply holdings by this. */
export function ratioFactor(e: Pick<Entry, "entry_type" | "ratio_new" | "ratio_old">): number {
  const n = Number(e.ratio_new);
  const o = Number(e.ratio_old);
  if (!(n > 0) || !(o > 0)) throw new JournalError("Ratio must be two positive whole numbers.");
  return e.entry_type === "BONUS" ? (o + n) / o : n / o;
}

function fmtQty(n: number) {
  return round4(n).toLocaleString("en-IN", { maximumFractionDigits: 4 });
}

/** Replays one stock's entries and returns where it stands. Throws JournalError if a SELL exceeds holdings. */
export function buildPosition(entries: Entry[]): Position {
  if (entries.length === 0) throw new JournalError("No entries.");
  const { exchange, symbol } = entries[0];
  const lots: Lot[] = [];
  const sells: SellResult[] = [];
  const ordered = sortEntries(entries);

  for (const e of ordered) {
    const qty = Number(e.qty ?? 0);
    const price = Number(e.price ?? 0);
    switch (e.entry_type) {
      case "OPENING":
      case "BUY": {
        if (!(qty > 0) || !(price > 0)) throw new JournalError("Quantity and price must be more than zero.", e.id);
        lots.push({ entryId: e.id, date: e.trade_date, qty, costPerShare: price });
        break;
      }
      case "SELL": {
        if (!(qty > 0) || !(price > 0)) throw new JournalError("Quantity and price must be more than zero.", e.id);
        const held = lots.reduce((s, l) => s + l.qty, 0);
        if (qty > held + EPS) {
          throw new JournalError(
            `On ${e.trade_date} you held ${fmtQty(held)} ${symbol} shares, so you can't sell ${fmtQty(qty)}.`,
            e.id,
          );
        }
        let left = qty;
        let cost = 0;
        while (left > EPS && lots.length) {
          const lot = lots[0];
          const take = Math.min(lot.qty, left);
          cost += take * lot.costPerShare;
          lot.qty -= take;
          left -= take;
          if (lot.qty <= EPS) lots.shift();
        }
        const proceeds = qty * price;
        sells.push({ entryId: e.id, date: e.trade_date, qty, proceeds, cost, pnl: proceeds - cost });
        break;
      }
      case "BONUS":
      case "SPLIT": {
        // Spread across existing lots: same total cost, more shares, original dates kept.
        const f = ratioFactor(e);
        for (const lot of lots) {
          lot.qty *= f;
          lot.costPerShare /= f;
        }
        break;
      }
    }
  }

  const qty = round4(lots.reduce((s, l) => s + l.qty, 0));
  const invested = lots.reduce((s, l) => s + l.qty * l.costPerShare, 0);
  return {
    key: positionKey(exchange, symbol),
    exchange,
    symbol,
    qty,
    invested,
    avgCost: qty > EPS ? invested / qty : 0,
    realised: sells.reduce((s, x) => s + x.pnl, 0),
    soldCost: sells.reduce((s, x) => s + x.cost, 0),
    lots: lots.map((l) => ({ ...l, qty: round4(l.qty) })),
    sells,
    entries: ordered,
  };
}

/** Groups entries by stock and builds every position. */
export function buildPositions(entries: Entry[]): Position[] {
  const groups = new Map<string, Entry[]>();
  for (const e of entries) {
    const k = positionKey(e.exchange, e.symbol);
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  return [...groups.values()].map(buildPosition).sort((a, b) => a.symbol.localeCompare(b.symbol));
}

/** Checks a stock's entries still add up (e.g. after an edit or delete); returns an error message or null. */
export function validateStock(entries: Entry[]): string | null {
  if (entries.length === 0) return null;
  try {
    buildPosition(entries);
    return null;
  } catch (err) {
    if (err instanceof JournalError) return err.message;
    throw err;
  }
}

// ---------- Valuation and summaries ----------

export type Quote = { price: number; prevClose: number | null; name?: string };

export type ValuedPosition = Position & {
  sector: string;
  name: string;
  price: number | null;
  value: number | null; // qty × price
  unrealised: number | null;
  unrealisedPct: number | null;
  dayChange: number | null; // ₹ move today on shares held
  totalPnl: number; // realised + unrealised (unrealised counted as 0 if no price)
  weight: number; // share of portfolio current value, %
};

export type Totals = {
  invested: number;
  value: number;
  unrealised: number;
  realised: number;
  totalPnl: number;
  dayChange: number;
  returnPct: number | null; // total P&L ÷ total cost of every share ever bought
  priced: boolean; // false when some open holdings have no price
};

export function valuePositions(
  positions: Position[],
  quotes: Map<string, Quote>,
  sectorOf: (symbol: string) => string,
): ValuedPosition[] {
  const rows = positions.map((p) => {
    const q = quotes.get(p.key);
    const price = q?.price ?? null;
    const held = p.qty > EPS;
    const value = held && price !== null ? p.qty * price : held ? null : 0;
    const unrealised = value === null ? null : held ? value - p.invested : 0;
    return {
      ...p,
      sector: sectorOf(p.symbol),
      name: q?.name ?? p.symbol,
      price,
      value,
      unrealised,
      unrealisedPct: unrealised !== null && p.invested > EPS ? (unrealised / p.invested) * 100 : null,
      dayChange: held && price !== null && q?.prevClose ? (price - q.prevClose) * p.qty : held ? null : 0,
      totalPnl: p.realised + (unrealised ?? 0),
      weight: 0,
    };
  });
  const total = rows.reduce((s, r) => s + (r.value ?? 0), 0);
  for (const r of rows) r.weight = total > 0 && r.value ? (r.value / total) * 100 : 0;
  return rows;
}

export function totals(rows: ValuedPosition[]): Totals {
  const open = rows.filter((r) => r.qty > EPS);
  const invested = open.reduce((s, r) => s + r.invested, 0);
  const value = open.reduce((s, r) => s + (r.value ?? r.invested), 0);
  const unrealised = open.reduce((s, r) => s + (r.unrealised ?? 0), 0);
  const realised = rows.reduce((s, r) => s + r.realised, 0);
  const basis = invested + rows.reduce((s, r) => s + r.soldCost, 0);
  return {
    invested,
    value,
    unrealised,
    realised,
    totalPnl: realised + unrealised,
    dayChange: open.reduce((s, r) => s + (r.dayChange ?? 0), 0),
    returnPct: basis > EPS ? ((realised + unrealised) / basis) * 100 : null,
    priced: open.every((r) => r.price !== null),
  };
}

export type SectorRow = {
  sector: string;
  stocks: number;
  invested: number;
  value: number;
  unrealised: number;
  unrealisedPct: number | null;
  realised: number;
  weight: number;
};

export function sectorSummary(rows: ValuedPosition[]): SectorRow[] {
  const map = new Map<string, SectorRow>();
  for (const r of rows) {
    const s = map.get(r.sector) ?? { sector: r.sector, stocks: 0, invested: 0, value: 0, unrealised: 0, unrealisedPct: null, realised: 0, weight: 0 };
    if (r.qty > EPS) {
      s.stocks += 1;
      s.invested += r.invested;
      s.value += r.value ?? r.invested;
      s.unrealised += r.unrealised ?? 0;
    }
    s.realised += r.realised;
    map.set(r.sector, s);
  }
  const list = [...map.values()];
  const total = list.reduce((a, s) => a + s.value, 0);
  for (const s of list) {
    s.weight = total > 0 ? (s.value / total) * 100 : 0;
    s.unrealisedPct = s.invested > EPS ? (s.unrealised / s.invested) * 100 : null;
  }
  return list.sort((a, b) => b.value - a.value || b.realised - a.realised);
}

export const isOpen = (p: { qty: number }) => p.qty > EPS;
