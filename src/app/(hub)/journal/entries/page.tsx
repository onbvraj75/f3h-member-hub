import { loadJournal } from "@/lib/journal/load";
import { JournalShell } from "@/components/journal/JournalShell";
import { JournalSetupNeeded } from "@/components/journal/SetupNeeded";
import { EntriesTable } from "@/components/journal/EntriesTable";

export const metadata = { title: "Entries · Trading journal · F3H" };

export default async function EntriesPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const data = await loadJournal(p);
  if (data.setupNeeded) return <JournalSetupNeeded />;
  return (
    <JournalShell portfolios={data.portfolios} selected={data.selected} priced={data.totals.priced}>
      <EntriesTable entries={data.entries} portfolioNames={Object.fromEntries(data.portfolios.map((x) => [x.id, x.name]))} selected={data.selected} />
    </JournalShell>
  );
}
