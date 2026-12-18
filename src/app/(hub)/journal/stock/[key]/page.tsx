import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { loadJournal } from "@/lib/journal/load";
import { dateIN, inr, qty } from "@/lib/journal/format";
import { withP } from "@/components/journal/JournalShell";
import { JournalSetupNeeded } from "@/components/journal/SetupNeeded";
import { EntriesTable } from "@/components/journal/EntriesTable";
import { PnL } from "@/components/journal/Money";

export default async function StockPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ p?: string }> }) {
  const [{ key: raw }, { p }] = await Promise.all([params, searchParams]);
  const key = decodeURIComponent(raw);
  const data = await loadJournal(p);
  if (data.setupNeeded) return <JournalSetupNeeded />;
  const r = data.rows.find((x) => x.key === key);
  if (!r) notFound();
  const [exchange, symbol] = key.split(":");
  const facts: [string, React.ReactNode][] = [
    ["Shares held", qty(r.qty)],
    ["Average cost", inr(r.avgCost, 2)],
    ["Invested", inr(r.invested)],
    ["Price", inr(r.price, 2)],
    ["Current value", inr(r.value)],
    ["Unrealised", <PnL key="u" value={r.unrealised} percent={r.unrealisedPct} />],
    ["Realised", <PnL key="r" value={r.realised} />],
    ["Total P&L", <PnL key="t" value={r.totalPnl} />],
  ];

  return (
    <div>
      <Link href={withP("/journal/holdings", data.selected)} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900"><ArrowLeft size={16} /> Holdings</Link>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">{symbol}</h1>
          <p className="text-sm text-slate-500">{r.name !== symbol ? `${r.name} · ` : ""}{exchange} · {r.sector}</p>
        </div>
        <Link href={withP(`/journal/new?symbol=${encodeURIComponent(symbol)}&exchange=${exchange}`, data.selected)} className="btn-gold"><Plus size={16} /> Add entry for {symbol}</Link>
      </div>

      <div className="card grid grid-cols-2 gap-px overflow-hidden bg-slate-100 sm:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="bg-white p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
            <div className="mt-1 text-lg font-bold tabular-nums text-navy-900">{value}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <h2 className="border-b border-slate-100 px-5 py-4 font-bold text-navy-900">Shares held, oldest first</h2>
          {r.lots.length === 0 ? <p className="p-5 text-sm text-slate-500">All shares sold.</p> : (
            <table className="w-full">
              <thead className="bg-slate-50"><tr><th className="th">Bought on</th><th className="th text-right">Qty</th><th className="th text-right">Cost / share</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {r.lots.map((l, i) => (
                  <tr key={i}><td className="td">{dateIN(l.date)}</td><td className="td text-right tabular-nums">{qty(l.qty)}</td><td className="td text-right tabular-nums">{inr(l.costPerShare, 2)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="px-5 py-3 text-xs text-slate-400">When you sell, the oldest shares here are sold first (FIFO). Bonus and split adjust each row.</p>
        </section>
        <section className="card overflow-hidden">
          <h2 className="border-b border-slate-100 px-5 py-4 font-bold text-navy-900">Profit on sells</h2>
          {r.sells.length === 0 ? <p className="p-5 text-sm text-slate-500">No sells yet.</p> : (
            <table className="w-full">
              <thead className="bg-slate-50"><tr><th className="th">Sold on</th><th className="th text-right">Qty</th><th className="th text-right">FIFO cost</th><th className="th text-right">Sold for</th><th className="th text-right">Profit</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {[...r.sells].sort((a, b) => b.date.localeCompare(a.date)).map((s) => (
                  <tr key={s.entryId}><td className="td">{dateIN(s.date)}</td><td className="td text-right tabular-nums">{qty(s.qty)}</td><td className="td text-right tabular-nums">{inr(s.cost)}</td><td className="td text-right tabular-nums">{inr(s.proceeds)}</td><td className="td text-right"><PnL value={s.pnl} /></td></tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <h2 className="mb-3 mt-8 font-bold text-navy-900">Entries</h2>
      <EntriesTable entries={r.entries} portfolioNames={Object.fromEntries(data.portfolios.map((x) => [x.id, x.name]))} selected={data.selected} showSearch={false} />
    </div>
  );
}
