import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { dateIN } from "@/lib/journal/format";

export const metadata = { title: "Journal totals · Admin · F3H" };

type Stat = { exchange: string; symbol: string; members: number; entries: number; last_entry: string };
type Totals = { members: number; portfolios: number; entries: number; stocks: number };

export default async function AdminJournalPage() {
  const supabase = await createClient();
  const [stats, totals] = await Promise.all([supabase.rpc("journal_group_stats"), supabase.rpc("journal_group_totals")]);
  if (stats.error || totals.error) {
    return (
      <div className="card p-6 text-sm text-rose-700">
        The trading journal&apos;s database tables aren&apos;t set up yet. Run the <code>trading_journal</code> SQL in Supabase&apos;s SQL editor, then reload this page.
      </div>
    );
  }
  const t = ((totals.data ?? []) as Totals[])[0] ?? { members: 0, portfolios: 0, entries: 0, stocks: 0 };
  const rows = (stats.data ?? []) as Stat[];
  return (
    <div>
      <PageHeader
        title="Journal totals"
        subtitle="Anonymous group figures from members' trading journals. Individual trades, amounts and names stay private to each member."
      />
      <div className="grid gap-4 sm:grid-cols-4">
        {[["Members using it", t.members], ["Portfolios", t.portfolios], ["Entries logged", t.entries], ["Different stocks", t.stocks]].map(([label, n]) => (
          <div key={label} className="card p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
            <div className="mt-2 text-3xl font-bold text-navy-900">{Number(n).toLocaleString("en-IN")}</div>
          </div>
        ))}
      </div>
      <section className="card mt-6 overflow-hidden">
        <h2 className="border-b border-slate-100 px-5 py-4 font-bold text-navy-900">Most-logged stocks</h2>
        {rows.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No journal entries yet.</p>
        ) : (
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr><th className="th">#</th><th className="th">Stock</th><th className="th text-right">Members logging it</th><th className="th text-right">Entries</th><th className="th text-right">Latest entry</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, i) => (
                <tr key={`${r.exchange}:${r.symbol}`}>
                  <td className="td text-slate-400">{i + 1}</td>
                  <td className="td font-semibold text-navy-900">{r.symbol} <span className="text-xs font-normal text-slate-400">{r.exchange}</span></td>
                  <td className="td text-right tabular-nums">{r.members}</td>
                  <td className="td text-right tabular-nums">{r.entries}</td>
                  <td className="td text-right">{dateIN(r.last_entry)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
