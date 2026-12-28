import { PageHeader } from "@/components/ui/PageHeader";
import { SectorExplorer } from "@/components/market/SectorExplorer";
import { SectorHeatmap } from "@/components/market/SectorHeatmap";
import { rankSectors, sectorStocks, type SectorPerf } from "@/lib/market/data";
import { loadOthersSector } from "@/lib/market/custom";

export const metadata = { title: "Top sectors · F3H" };
// The first visit after the cache expires fetches every sector's stocks, which can take a while.
export const maxDuration = 60;

const day = (ms: number) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(ms);

export default async function SectorsPage() {
  const [{ sectors: ranked, week }, others] = await Promise.all([rankSectors(), loadOthersSector()]);
  let othersPerf: SectorPerf | null = null;
  if (others) {
    // Same measure as the sectors: average change of the admin's picks over the same week.
    const rows = await sectorStocks(others);
    const avg = rows.length ? rows.reduce((a, r) => a + r.weekChange, 0) / rows.length : 0;
    othersPerf = { id: others.id, name: others.name, weekChange: avg, stocks: rows.length };
  }
  const weekLabel = week ? `${day(week.from)} – ${day(week.to)}` : "last week";
  return (
    <div>
      <PageHeader
        title="Sector breakouts"
        subtitle={`The 5 strongest of ${ranked.length || 20} NSE sectors for the week of ${weekLabel} (Monday to Friday). The ranking is refreshed every Friday at 8:00 PM IST. Pick a sector to scan every stock in its Nifty index for breakouts.`}
      />
      {ranked.length === 0 && !othersPerf ? (
        <div className="card p-8 text-center text-sm text-slate-500">Market data is unavailable right now. Please try again in a few minutes.</div>
      ) : (
        <SectorExplorer sectors={ranked.slice(0, 5)} extra={othersPerf} />
      )}
      <SectorHeatmap sectors={ranked} weekLabel={weekLabel} />
      <p className="mt-6 text-xs text-slate-400">
        A sector&apos;s weekly change is the average change of all its Nifty index stocks, each counted equally, from the close before Monday to the close of the last trading day of that week. Every sector is measured the same way, and prices during the current week don&apos;t move the ranking. Breakout signals (RSI, EMAs, volume) use the latest prices. Data from Yahoo Finance, delayed. For education only, not investment advice.
      </p>
    </div>
  );
}
