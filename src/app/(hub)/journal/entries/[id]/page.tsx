import { notFound } from "next/navigation";
import { loadBasics } from "@/lib/journal/load";
import { PageHeader } from "@/components/ui/PageHeader";
import { JournalSetupNeeded } from "@/components/journal/SetupNeeded";
import { EntryForm } from "@/components/journal/EntryForm";
import { withP } from "@/components/journal/JournalShell";

export const metadata = { title: "Edit entry · Trading journal · F3H" };

export default async function EditEntryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ p?: string }> }) {
  const [{ id }, { p }] = await Promise.all([params, searchParams]);
  const data = await loadBasics();
  if (data.setupNeeded) return <JournalSetupNeeded />;
  const e = data.entries.find((x) => x.id === id);
  if (!e) notFound();
  const s = (n: number | null) => (n === null ? "" : String(n));
  return (
    <div>
      <PageHeader title={`Edit ${e.symbol} entry`} subtitle="Changes recalculate every total for this stock." />
      <EntryForm
        portfolios={data.portfolios}
        entries={data.entries}
        entryId={e.id}
        backHref={withP("/journal/entries", p ?? "all")}
        initial={{
          portfolio_id: e.portfolio_id, exchange: e.exchange, symbol: e.symbol, entry_type: e.entry_type, trade_date: e.trade_date,
          qty: s(e.qty), price: s(e.price), ratio_new: s(e.ratio_new) || "1", ratio_old: s(e.ratio_old) || "1", note: e.note ?? "",
        }}
      />
    </div>
  );
}
