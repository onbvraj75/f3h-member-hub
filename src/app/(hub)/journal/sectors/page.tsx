import Link from "next/link";
import { loadJournal } from "@/lib/journal/load";
import { isOpen } from "@/lib/journal/engine";
import { inr, pct, qty } from "@/lib/journal/format";
import { JournalShell, withP } from "@/components/journal/JournalShell";
import { JournalSetupNeeded } from "@/components/journal/SetupNeeded";
import { SectorDonut, sectorColor } from "@/components/journal/SectorDonut";
import { PnL } from "@/components/journal/Money";

export const metadata = { title: "Sectors · Trading journal · F3H" };

export default async function JournalSectorsPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const data = await loadJournal(p);
  if (data.setupNeeded) return <JournalSetupNeeded />;
  const colored = data.sectors.filter((s) => s.weight > 0);

  return (
    <JournalShell portfolios={data.portfolios} selected={data.selected} priced={data.totals.priced}>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-6">
          <h2 className="mb-4 font-bold text-navy-900">Where your money is</h2>
          <SectorDonut sectors={data.sectors} />
          <p className="mt-4 text-xs text-slate-400">Sectors follow the official Nifty sector indices. Stocks outside them are under Others.</p>
        </section>
        <section className="space-y-4 lg:col-span-2">
          {data.sectors.length === 0 && <div className="card p-6 text-sm text-slate-500">No entries yet.</div>}
          {data.sectors.map((s) => {
            const stocks = data.rows.filter((r) => r.sector === s.sector);
            const i = colored.indexOf(s);
            return (
              <details key={s.sector} className="card group overflow-hidden" open={data.sectors.length <= 3}>
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4">
                  <span className="flex min-w-[180px] flex-1 items-center gap-2 font-bold text-navy-900">
                    <span className="h-3 w-3 rounded-full" style={{ background: i >= 0 ? sectorColor(i) : "#CBD5E1" }} />
                    {s.sector}
                    <span className="text-xs font-medium text-slate-400">{s.stocks} held</span>
                  </span>
                  <span className="text-sm"><span className="text-slate-500">Value </span><b className="tabular-nums text-navy-900">{inr(s.value)}</b></span>
                  <span className="text-sm"><span className="text-slate-500">Unrealised </span><PnL value={s.unrealised} percent={s.unrealisedPct} /></span>
                  <span className="text-sm"><span className="text-slate-500">Realised </span><PnL value={s.realised} /></span>
                  <span className="pill bg-navy-900/5 text-navy-800">{s.weight.toFixed(1)}%</span>
                </summary>
                <div className="overflow-x-auto border-t border-slate-100">
                  <table className="w-full min-w-[600px]">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="th">Stock</th>
                        <th className="th text-right">Qty</th>
                        <th className="th text-right">Invested</th>
                        <th className="th text-right">Value</th>
                        <th className="th text-right">Unrealised</th>
                        <th className="th text-right">Realised</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stocks.map((r) => (
                        <tr key={r.key}>
                          <td className="td">
                            <Link href={withP(`/journal/stock/${encodeURIComponent(r.key)}`, data.selected)} className="font-semibold text-navy-900 hover:underline">{r.symbol}</Link>
                            {!isOpen(r) && <span className="ml-2 text-xs text-slate-400">closed</span>}
                          </td>
                          <td className="td text-right tabular-nums">{qty(r.qty)}</td>
                          <td className="td text-right tabular-nums">{inr(r.invested)}</td>
                          <td className="td text-right tabular-nums">{inr(r.value)}</td>
                          <td className="td text-right"><PnL value={r.unrealised} percent={r.unrealisedPct} /></td>
                          <td className="td text-right"><PnL value={r.realised} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="px-5 py-2 text-xs text-slate-400">{pct(s.unrealisedPct)} on what you hold in this sector.</div>
                </div>
              </details>
            );
          })}
        </section>
      </div>
    </JournalShell>
  );
}
