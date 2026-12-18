import { loadBasics } from "@/lib/journal/load";
import { PageHeader } from "@/components/ui/PageHeader";
import { JournalSetupNeeded } from "@/components/journal/SetupNeeded";
import { EntryForm } from "@/components/journal/EntryForm";
import { withP } from "@/components/journal/JournalShell";
import { ENTRY_TYPES } from "@/lib/journal/shared";
import type { EntryType, Exchange } from "@/lib/journal/engine";

export const metadata = { title: "Add entry · Trading journal · F3H" };

export default async function NewEntryPage({ searchParams }: { searchParams: Promise<{ p?: string; symbol?: string; exchange?: string; type?: string }> }) {
  const sp = await searchParams;
  const data = await loadBasics();
  if (data.setupNeeded) return <JournalSetupNeeded />;
  const selected = sp.p && data.portfolios.some((x) => x.id === sp.p) ? sp.p : "all";
  const type = ENTRY_TYPES.some((t) => t.value === sp.type) ? (sp.type as EntryType) : undefined;
  return (
    <div>
      <PageHeader title="Add entry" subtitle="Log a trade or a bonus/split. Everything else in your journal updates from it." />
      <EntryForm
        portfolios={data.portfolios}
        entries={data.entries}
        backHref={withP("/journal/entries", selected)}
        initial={{
          portfolio_id: selected !== "all" ? selected : data.portfolios[0]?.id,
          symbol: sp.symbol ?? "",
          exchange: sp.exchange === "BSE" ? ("BSE" as Exchange) : ("NSE" as Exchange),
          ...(type ? { entry_type: type } : {}),
        }}
      />
    </div>
  );
}
