import Link from "next/link";
import clsx from "clsx";
import { AlertTriangle, BookOpenCheck } from "lucide-react";
import { loadJournal } from "@/lib/journal/load";
import { isOpen } from "@/lib/journal/engine";
import { inr, pct, signedInr, tone } from "@/lib/journal/format";
import { JournalShell, withP } from "@/components/journal/JournalShell";
import { JournalSetupNeeded } from "@/components/journal/SetupNeeded";
import { SectorDonut } from "@/components/journal/SectorDonut";
import { PnL } from "@/components/journal/Money";

export const metadata = { title: "Trading journal · F3H" };

const CONCENTRATION_LIMIT = 30; // % in one sector before we flag it

function Card({ label, value, hint, className }: { label: string; value: React.ReactNode; hint?: React.ReactNode; className?: string }) {
  return (
    <div className={clsx("card p-5", className)}>
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-bold tracking-tight text-navy-900 tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

export default async function JournalOverview({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const data = await loadJournal(p);
  if (data.setupNeeded) return <JournalSetupNeeded />;
  const { totals: t, rows, sectors, selected } = data;

  if (data.entries.length === 0) {
    return (
      <JournalShell portfolios={data.portfolios} selected={selected}>
        <div className="card flex flex-col items-center gap-3 p-10 text-center">
          <BookOpenCheck className="text-gold-500" size={36} />
          <h2 className="text-lg font-bold text-navy-900">Start your journal</h2>
          <p className="max-w-md text-sm text-slate-500">
            Add the stocks you already hold as an <b>Opening balance</b> (quantity and average price), then log each new Buy and Sell as you trade.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Link href={withP("/journal/new?type=OPENING", selected)} className="btn-gold">Add your first holding</Link>
            <Link href={withP("/journal/import", selected)} className="btn-ghost">Import from Zerodha, Groww or ICICI Direct</Link>
          </div>
        </div>
      </JournalShell>
    );
  }

  const open = rows.filter(isOpen).filter((r) => r.unrealisedPct !== null);
  const gainers = [...open].sort((a, b) => b.unrealisedPct! - a.unrealisedPct!).filter((r) => r.unrealisedPct! > 0).slice(0, 5);
  const losers = [...open].sort((a, b) => a.unrealisedPct! - b.unrealisedPct!).filter((r) => r.unrealisedPct! < 0).slice(0, 5);
  const heavy = sectors.find((s) => s.weight > CONCENTRATION_LIMIT && sectors.filter((x) => x.weight > 0).length > 1);
  const investedPct = t.invested > 0 ? (t.unrealised / t.invested) * 100 : null;
  const dayPct = t.value - t.dayChange > 0 ? (t.dayChange / (t.value - t.dayChange)) * 100 : null;

  return (
    <JournalShell portfolios={data.portfolios} selected={selected} priced={t.priced}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card label="Current value" value={inr(t.value)} hint={`${rows.filter(isOpen).length} stocks held`} className="border-gold-300/60 bg-gradient-to-br from-white to-gold-50" />
        <Card label="Invested" value={inr(t.invested)} hint="Cost of shares you hold now" />
        <Card
          label="Total P&L"
          value={<span className={tone(t.totalPnl)}>{signedInr(t.totalPnl)}</span>}
          hint={<>Return {<span className={clsx("font-semibold", tone(t.returnPct))}>{pct(t.returnPct)}</span>} · booked {signedInr(t.realised)} · on paper {signedInr(t.unrealised)} ({pct(investedPct)})</>}
        />
        <Card label="Today" value={<span className={tone(t.dayChange)}>{signedInr(t.dayChange)}</span>} hint={pct(dayPct)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <section className="card p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-navy-900">Sector mix</h2>
            <Link href={withP("/journal/sectors", selected)} className="text-xs font-semibold text-navy-700 underline">Details</Link>
          </div>
          <SectorDonut sectors={sectors} />
          {heavy && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              {heavy.weight.toFixed(0)}% of your portfolio is in {heavy.sector}, above {CONCENTRATION_LIMIT}%.
            </div>
          )}
        </section>

        <section className="grid gap-6 sm:grid-cols-2 lg:col-span-3">
          {[
            { title: "Top gainers", list: gainers, empty: "No stocks in profit yet." },
            { title: "Top losers", list: losers, empty: "No stocks in loss. Nice." },
          ].map((block) => (
            <div key={block.title} className="card p-6">
              <h2 className="mb-3 font-bold text-navy-900">{block.title}</h2>
              {block.list.length === 0 ? (
                <p className="text-sm text-slate-500">{block.empty}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {block.list.map((r) => (
                    <li key={r.key} className="flex items-center justify-between py-2.5">
                      <Link href={withP(`/journal/stock/${encodeURIComponent(r.key)}`, selected)} className="min-w-0">
                        <div className="truncate font-semibold text-navy-900 hover:underline">{r.symbol}</div>
                        <div className="text-xs text-slate-500">{r.sector}</div>
                      </Link>
                      <div className="text-right">
                        <div className={clsx("text-sm font-bold tabular-nums", tone(r.unrealisedPct))}>{pct(r.unrealisedPct)}</div>
                        <PnL value={r.unrealised} className="text-xs" />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      </div>
    </JournalShell>
  );
}
