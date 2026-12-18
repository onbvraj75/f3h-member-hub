import Link from "next/link";
import { loadJournal } from "@/lib/journal/load";
import { isOpen } from "@/lib/journal/engine";
import { inr, pct, qty, tone } from "@/lib/journal/format";
import { JournalShell, withP } from "@/components/journal/JournalShell";
import { JournalSetupNeeded } from "@/components/journal/SetupNeeded";
import { PnL } from "@/components/journal/Money";

export const metadata = { title: "Holdings · Trading journal · F3H" };

export default async function HoldingsPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const data = await loadJournal(p);
  if (data.setupNeeded) return <JournalSetupNeeded />;
  const open = data.rows.filter(isOpen);
  const closed = data.rows.filter((r) => !isOpen(r));
  const link = (key: string) => withP(`/journal/stock/${encodeURIComponent(key)}`, data.selected);

  return (
    <JournalShell portfolios={data.portfolios} selected={data.selected} priced={data.totals.priced}>
      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-bold text-navy-900">Open positions <span className="ml-1 text-sm font-medium text-slate-400">{open.length}</span></h2>
        </div>
        {open.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">You don&apos;t hold any stocks yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px]">
              <thead className="bg-slate-50">
                <tr>
                  <th className="th">Stock</th>
                  <th className="th text-right">Qty</th>
                  <th className="th text-right">Avg cost</th>
                  <th className="th text-right">Invested</th>
                  <th className="th text-right">Price</th>
                  <th className="th text-right">Value</th>
                  <th className="th text-right">Unrealised</th>
                  <th className="th text-right">Realised</th>
                  <th className="th text-right">Today</th>
                  <th className="th text-right">Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {open.map((r) => (
                  <tr key={r.key} className="hover:bg-slate-50/60">
                    <td className="td">
                      <Link href={link(r.key)} className="font-semibold text-navy-900 hover:underline">{r.symbol}</Link>
                      <div className="text-xs text-slate-400">{r.exchange} · {r.sector}</div>
                    </td>
                    <td className="td text-right tabular-nums">{qty(r.qty)}</td>
                    <td className="td text-right tabular-nums">{inr(r.avgCost, 2)}</td>
                    <td className="td text-right tabular-nums">{inr(r.invested)}</td>
                    <td className="td text-right tabular-nums">{inr(r.price, 2)}</td>
                    <td className="td text-right tabular-nums font-semibold text-navy-900">{inr(r.value)}</td>
                    <td className="td text-right"><PnL value={r.unrealised} percent={r.unrealisedPct} /></td>
                    <td className="td text-right"><PnL value={r.realised} /></td>
                    <td className={`td text-right tabular-nums ${tone(r.dayChange)}`}>{r.dayChange === null ? "—" : (r.dayChange > 0 ? "+" : "") + inr(r.dayChange)}</td>
                    <td className="td text-right tabular-nums">{r.weight.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-semibold">
                <tr>
                  <td className="td">Total</td>
                  <td className="td" colSpan={2} />
                  <td className="td text-right tabular-nums">{inr(data.totals.invested)}</td>
                  <td className="td" />
                  <td className="td text-right tabular-nums text-navy-900">{inr(data.totals.value)}</td>
                  <td className="td text-right"><PnL value={data.totals.unrealised} percent={data.totals.invested ? (data.totals.unrealised / data.totals.invested) * 100 : null} /></td>
                  <td className="td text-right"><PnL value={open.reduce((s, r) => s + r.realised, 0)} /></td>
                  <td className={`td text-right tabular-nums ${tone(data.totals.dayChange)}`}>{(data.totals.dayChange > 0 ? "+" : "") + inr(data.totals.dayChange)}</td>
                  <td className="td text-right">100%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {closed.length > 0 && (
        <section className="card mt-6 overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-bold text-navy-900">Closed positions <span className="ml-1 text-sm font-medium text-slate-400">{closed.length}</span></h2>
            <p className="text-xs text-slate-500">Stocks you have fully sold.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead className="bg-slate-50">
                <tr>
                  <th className="th">Stock</th>
                  <th className="th text-right">Bought for</th>
                  <th className="th text-right">Sold for</th>
                  <th className="th text-right">Realised</th>
                  <th className="th text-right">Return</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {closed.map((r) => {
                  const sold = r.sells.reduce((s, x) => s + x.proceeds, 0);
                  return (
                    <tr key={r.key}>
                      <td className="td"><Link href={link(r.key)} className="font-semibold text-navy-900 hover:underline">{r.symbol}</Link><div className="text-xs text-slate-400">{r.sector}</div></td>
                      <td className="td text-right tabular-nums">{inr(r.soldCost)}</td>
                      <td className="td text-right tabular-nums">{inr(sold)}</td>
                      <td className="td text-right"><PnL value={r.realised} /></td>
                      <td className={`td text-right tabular-nums font-semibold ${tone(r.realised)}`}>{pct(r.soldCost ? (r.realised / r.soldCost) * 100 : null)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </JournalShell>
  );
}
