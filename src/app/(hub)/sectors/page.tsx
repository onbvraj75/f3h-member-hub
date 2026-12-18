import { PageHeader } from "@/components/ui/PageHeader";
import { SectorExplorer } from "@/components/market/SectorExplorer";
import { rankSectors, topStocks, type SectorPerf } from "@/lib/market/data";
import { loadOthersSector } from "@/lib/market/custom";

export const metadata = { title: "Top sectors · F3H" };

export default async function SectorsPage() {
  const [ranked, others] = await Promise.all([rankSectors(), loadOthersSector()]);
  let othersPerf: SectorPerf | null = null;
  if (others) {
    // Average 1-week change of the admin's picks, so the button reads like the others.
    const rows = await topStocks(others, others.stocks.length);
    const avg = rows.length ? rows.reduce((a, r) => a + r.weekChange, 0) / rows.length : 0;
    othersPerf = { id: others.id, name: others.name, weekChange: avg, last: null };
  }
  return (
    <div>
      <PageHeader
        title="Top sectors this week"
        subtitle="NSE sectoral indices ranked by their change over the last 5 trading sessions. Pick a sector to see its 5 best performing stocks."
      />
      {ranked.length === 0 && !othersPerf ? (
        <div className="card p-8 text-center text-sm text-slate-500">Market data is unavailable right now. Please try again in a few minutes.</div>
      ) : (
        <SectorExplorer sectors={ranked.slice(0, 5)} extra={othersPerf} />
      )}
      <p className="mt-6 text-xs text-slate-400">
        Data from Yahoo Finance, delayed and refreshed every 15 minutes. RSI is 14-day (Wilder). For education only, not investment advice.
      </p>
    </div>
  );
}
