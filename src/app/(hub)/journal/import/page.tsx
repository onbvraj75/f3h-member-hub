import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { loadBasics } from "@/lib/journal/load";
import { PageHeader } from "@/components/ui/PageHeader";
import { JournalSetupNeeded } from "@/components/journal/SetupNeeded";
import { ImportWizard } from "@/components/journal/ImportWizard";
import { withP } from "@/components/journal/JournalShell";

export const metadata = { title: "Import trades · Trading journal · F3H" };

export default async function ImportPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const data = await loadBasics();
  if (data.setupNeeded) return <JournalSetupNeeded />;
  const selected = p && data.portfolios.some((x) => x.id === p) ? p : "all";
  return (
    <div>
      <Link href={withP("/journal", selected)} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900"><ArrowLeft size={16} /> Journal</Link>
      <PageHeader title="Import trades" subtitle="Upload the tradebook from Zerodha, Groww or ICICI Direct. You review every trade before anything is saved." />
      <ImportWizard
        portfolios={data.portfolios}
        entries={data.entries}
        initialPortfolio={selected !== "all" ? selected : data.portfolios[0]?.id ?? ""}
        backHref={withP("/journal/holdings", selected)}
      />
    </div>
  );
}
