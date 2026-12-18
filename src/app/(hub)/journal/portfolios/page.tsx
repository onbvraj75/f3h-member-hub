import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { loadBasics } from "@/lib/journal/load";
import { PageHeader } from "@/components/ui/PageHeader";
import { JournalSetupNeeded } from "@/components/journal/SetupNeeded";
import { PortfoliosManager } from "@/components/journal/PortfoliosManager";
import { withP } from "@/components/journal/JournalShell";

export const metadata = { title: "Portfolios · Trading journal · F3H" };

export default async function PortfoliosPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const data = await loadBasics();
  if (data.setupNeeded) return <JournalSetupNeeded />;
  const counts: Record<string, number> = {};
  for (const e of data.entries) counts[e.portfolio_id] = (counts[e.portfolio_id] ?? 0) + 1;
  return (
    <div>
      <Link href={withP("/journal", p ?? "all")} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900"><ArrowLeft size={16} /> Journal</Link>
      <PageHeader title="Portfolios and sharing" subtitle="Keep separate accounts (different brokers, family members) and choose whether to share your % return." />
      <PortfoliosManager portfolios={data.portfolios} counts={counts} sharing={data.sharing} />
    </div>
  );
}
