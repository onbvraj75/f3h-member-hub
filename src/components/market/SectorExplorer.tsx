"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Loader2, TrendingDown, TrendingUp } from "lucide-react";
import type { SectorPerf, StockRow } from "@/lib/market/data";

const inr = (n: number | null) =>
  n === null ? "—" : "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;

function Change({ value }: { value: number }) {
  const up = value >= 0;
  return (
    <span className={clsx("inline-flex items-center gap-1 font-semibold tabular-nums", up ? "text-emerald-600" : "text-rose-600")}>
      {up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
      {pct(value)}
    </span>
  );
}

function RsiCell({ value }: { value: number | null }) {
  if (value === null) return <>—</>;
  const tone = value >= 70 ? "bg-rose-50 text-rose-700" : value <= 30 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-700";
  return <span className={clsx("pill tabular-nums", tone)}>{value.toFixed(1)}</span>;
}

function EmaCell({ ema, price }: { ema: number | null; price: number }) {
  if (ema === null) return <>—</>;
  return (
    <span className={clsx("tabular-nums", price >= ema ? "text-emerald-700" : "text-rose-700")} title={price >= ema ? "Price is above this EMA" : "Price is below this EMA"}>
      {inr(ema)}
    </span>
  );
}

type Loaded = { stocks: StockRow[]; asOf: string } | { error: string };

export function SectorExplorer({ sectors: top, extra }: { sectors: SectorPerf[]; extra?: SectorPerf | null }) {
  const sectors = extra ? [...top, extra] : top;
  const [selected, setSelected] = useState(sectors[0]?.id);
  const [cache, setCache] = useState<Record<string, Loaded>>({});
  const current = selected ? cache[selected] : undefined;

  useEffect(() => {
    if (!selected || cache[selected]) return;
    let alive = true;
    fetch(`/api/sectors/${selected}`)
      .then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok || !body) throw new Error(body?.error ?? "Could not load stocks. Please try again.");
        return body as { stocks: StockRow[]; asOf: string };
      })
      .then((d) => alive && setCache((c) => ({ ...c, [selected]: d })))
      .catch((e: Error) => alive && setCache((c) => ({ ...c, [selected]: { error: e.message } })));
    return () => {
      alive = false;
    };
  }, [selected, cache]);

  const sectorName = sectors.find((s) => s.id === selected)?.name;

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <div className="flex flex-col gap-2">
        {sectors.map((s, i) => {
          const active = s.id === selected;
          const isExtra = s.id === extra?.id;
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
                <span className={clsx("text-xs", active ? "text-slate-300" : "text-slate-500")}>{isExtra ? "Week, average" : "Week"}</span>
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
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-navy-900">{selected === extra?.id ? `${sectorName}: stocks picked by the admin` : `Top 5 stocks in ${sectorName}`}</h2>
            <p className="text-xs text-slate-500">Ranked by change over the last 5 trading sessions</p>
          </div>
          {current && "asOf" in current && (
            <span className="text-xs text-slate-400">
              Updated {new Date(current.asOf).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST
            </span>
          )}
        </div>
        {!current ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
            <Loader2 size={16} className="animate-spin" /> Loading stocks…
          </div>
        ) : "error" in current ? (
          <div className="p-12 text-center text-sm text-rose-600">{current.error}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="bg-slate-50">
                <tr>
                  <th className="th">Stock</th>
                  <th className="th text-right">Latest price</th>
                  <th className="th text-right">1W change</th>
                  <th className="th text-right">52W high</th>
                  <th className="th text-right">RSI (14)</th>
                  <th className="th text-right">20D EMA</th>
                  <th className="th text-right">100D EMA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {current.stocks.map((s) => (
                  <tr key={s.symbol} className="hover:bg-slate-50/60">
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
                    <td className="td text-right"><RsiCell value={s.rsi14} /></td>
                    <td className="td text-right"><EmaCell ema={s.ema20} price={s.price} /></td>
                    <td className="td text-right"><EmaCell ema={s.ema100} price={s.price} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
