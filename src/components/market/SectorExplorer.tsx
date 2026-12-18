"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Check, Flame, Loader2, TrendingDown, TrendingUp, X } from "lucide-react";
import type { SectorPerf, StockRow } from "@/lib/market/data";
import { SCREEN, SCREEN_LABEL } from "@/lib/market/screen";

const inr = (n: number | null) =>
  n === null ? "—" : "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
const compact = (n: number | null) => (n === null ? "—" : n.toLocaleString("en-IN", { notation: "compact", maximumFractionDigits: 1 }));

function Change({ value }: { value: number }) {
  const up = value >= 0;
  return (
    <span className={clsx("inline-flex items-center gap-1 font-semibold tabular-nums", up ? "text-emerald-600" : "text-rose-600")}>
      {up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
      {pct(value)}
    </span>
  );
}

function RsiCell({ value, pass }: { value: number | null; pass: boolean }) {
  if (value === null) return <>—</>;
  return <span className={clsx("pill tabular-nums", pass ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600")}>{value.toFixed(1)}</span>;
}

function EmaCell({ ema, pass }: { ema: number | null; pass: boolean }) {
  if (ema === null) return <>—</>;
  return (
    <span className={clsx("tabular-nums", pass ? "text-emerald-700" : "text-rose-700")} title={pass ? "Price is above this EMA" : "Price is below this EMA"}>
      {inr(ema)}
    </span>
  );
}

function VolumeCell({ row }: { row: StockRow }) {
  return (
    <div className="tabular-nums">
      <span className={clsx("pill", row.checks.volume ? "bg-gold-100 text-gold-700" : "bg-slate-100 text-slate-600")}>
        {row.volRatio === null ? "—" : `${row.volRatio.toFixed(1)}×`}
      </span>
      <div className="mt-0.5 text-xs text-slate-400">{compact(row.volume)} shares</div>
    </div>
  );
}

type Loaded = { stocks: StockRow[]; asOf: string; universe: "index" | "admin" } | { error: string };
type View = "breakouts" | "all";

export function SectorExplorer({ sectors: top, extra }: { sectors: SectorPerf[]; extra?: SectorPerf | null }) {
  const sectors = extra ? [...top, extra] : top;
  const [selected, setSelected] = useState(sectors[0]?.id);
  const [cache, setCache] = useState<Record<string, Loaded>>({});
  const [view, setView] = useState<View>("breakouts");
  const current = selected ? cache[selected] : undefined;

  useEffect(() => {
    if (!selected || cache[selected]) return;
    let alive = true;
    fetch(`/api/sectors/${selected}`)
      .then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok || !body) throw new Error(body?.error ?? "Could not load stocks. Please try again.");
        return body as Loaded;
      })
      .then((d) => alive && setCache((c) => ({ ...c, [selected]: d })))
      .catch((e: Error) => alive && setCache((c) => ({ ...c, [selected]: { error: e.message } })));
    return () => {
      alive = false;
    };
  }, [selected, cache]);

  const sectorName = sectors.find((s) => s.id === selected)?.name;
  const loaded = current && "stocks" in current ? current : null;
  const breakouts = loaded ? loaded.stocks.filter((s) => s.checks.all) : [];
  const rows = view === "breakouts" ? breakouts : loaded?.stocks ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <div className="flex flex-col gap-2">
        {sectors.map((s, i) => {
          const active = s.id === selected;
          const isExtra = s.id === extra?.id;
          const c = cache[s.id];
          const hits = c && "stocks" in c ? c.stocks.filter((x) => x.checks.all).length : null;
          return (
            <div key={s.id} className="contents">
              {isExtra && <div className="mt-3 px-1 text-[11px] font-semibold uppercase tracking-widest text-slate-400">Admin picks</div>}
              <button
                onClick={() => setSelected(s.id)}
                className={clsx(
                  "flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition",
                  active ? "border-navy-900 bg-navy-900 text-white shadow-lg shadow-navy-900/20" : "border-slate-200 bg-white hover:border-gold-400 hover:shadow-card",
                )}
              >
                <span className={clsx("grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold", active ? "bg-gold-500 text-navy-950" : "bg-slate-100 text-slate-500")}>
                  {isExtra ? "★" : i + 1}
                </span>
                <span className="flex-1">
                  <span className={clsx("block text-sm font-semibold", active ? "text-white" : "text-navy-900")}>{s.name}</span>
                  <span className={clsx("text-xs", active ? "text-slate-300" : "text-slate-500")}>
                    {isExtra || s.approx ? "Week, stock average" : "Week"}
                    {hits !== null && ` · ${hits} breakout${hits === 1 ? "" : "s"}`}
                  </span>
                </span>
                <span className={clsx("text-sm font-bold tabular-nums", s.weekChange >= 0 ? (active ? "text-emerald-300" : "text-emerald-600") : active ? "text-rose-300" : "text-rose-600")}>
                  {pct(s.weekChange)}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-semibold text-navy-900">
              {selected === extra?.id ? `${sectorName}: stocks picked by the admin` : `${sectorName}: breakout scan`}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
              <Flame size={13} className="shrink-0 text-gold-600" /> Breakout = {SCREEN_LABEL}
            </p>
          </div>
          <div className="flex shrink-0 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            {(["breakouts", "all"] as View[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={clsx("rounded-lg px-3 py-1.5 transition", view === v ? "bg-white text-navy-900 shadow" : "text-slate-500 hover:text-navy-900")}
              >
                {v === "breakouts" ? `Breakouts${loaded ? ` (${breakouts.length})` : ""}` : `All stocks${loaded ? ` (${loaded.stocks.length})` : ""}`}
              </button>
            ))}
          </div>
        </div>
        {!current ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
            <Loader2 size={16} className="animate-spin" /> Scanning every stock in the sector…
          </div>
        ) : "error" in current ? (
          <div className="p-12 text-center text-sm text-rose-600">{current.error}</div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            None of the {current.stocks.length} stocks in {sectorName} meet all four breakout conditions right now.
            <button className="ml-1 font-semibold text-navy-900 underline" onClick={() => setView("all")}>See all stocks</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] whitespace-nowrap">
              <thead className="bg-slate-50">
                <tr>
                  <th className="th">Stock</th>
                  <th className="th text-right">Latest price</th>
                  <th className="th text-right">1W change</th>
                  <th className="th text-right">52W high</th>
                  <th className="th text-right">RSI (14)</th>
                  <th className="th text-right">20D EMA</th>
                  <th className="th text-right">100D EMA</th>
                  <th className="th text-right">Vol vs 20D avg</th>
                  {view === "all" && <th className="th text-center">Breakout</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((s) => (
                  <tr key={s.symbol} className={clsx("hover:bg-slate-50/60", view === "all" && s.checks.all && "bg-gold-50/60")}>
                    <td className="td">
                      <div className="font-semibold text-navy-900">{s.symbol}</div>
                      {s.name !== s.symbol && <div className="max-w-[200px] truncate text-xs text-slate-500">{s.name}</div>}
                    </td>
                    <td className="td text-right font-semibold tabular-nums text-navy-900">{inr(s.price)}</td>
                    <td className="td text-right"><Change value={s.weekChange} /></td>
                    <td className="td text-right tabular-nums">
                      {inr(s.high52)}
                      <div className="text-xs text-slate-400">{s.fromHigh > -0.05 ? "At high" : `${s.fromHigh.toFixed(1)}% away`}</div>
                    </td>
                    <td className="td text-right"><RsiCell value={s.rsi14} pass={s.checks.rsi} /></td>
                    <td className="td text-right"><EmaCell ema={s.ema20} pass={s.checks.ema20} /></td>
                    <td className="td text-right"><EmaCell ema={s.ema100} pass={s.checks.ema100} /></td>
                    <td className="td text-right"><VolumeCell row={s} /></td>
                    {view === "all" && (
                      <td className="td text-center">
                        {s.checks.all ? <Check size={16} className="inline text-emerald-600" /> : <X size={16} className="inline text-slate-300" />}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-slate-100 px-5 py-2.5 text-[11px] text-slate-400">
          Green RSI = above {SCREEN.rsiAbove}. Green EMA = price is above it. Gold volume = at least {SCREEN.volumeMultiple}× the 20-day average.
        </div>
      </div>
    </div>
  );
}
