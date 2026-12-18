import Link from "next/link";
import { FileUp, Plus, Settings2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { PortfolioSwitcher } from "./PortfolioSwitcher";
import { JournalTabs } from "./JournalTabs";
import type { Portfolio } from "@/lib/journal/load";

export const withP = (href: string, p: string) => (p && p !== "all" ? `${href}${href.includes("?") ? "&" : "?"}p=${p}` : href);

export function JournalShell({
  portfolios, selected, children, priced = true,
}: { portfolios: Portfolio[]; selected: string; children: React.ReactNode; priced?: boolean }) {
  return (
    <div>
      <PageHeader
        title="Trading journal"
        subtitle="Your BUY and SELL log with holdings and profit by stock, sector and portfolio. Only you can see it."
        actions={
          <>
            <PortfolioSwitcher portfolios={portfolios} selected={selected} />
            <Link href={withP("/journal/portfolios", selected)} className="btn-ghost" title="Manage portfolios">
              <Settings2 size={16} /> <span className="hidden sm:inline">Portfolios</span>
            </Link>
            <Link href={withP("/journal/import", selected)} className="btn-ghost">
              <FileUp size={16} /> Import
            </Link>
            <Link href={withP("/journal/new", selected)} className="btn-gold">
              <Plus size={16} /> Add entry
            </Link>
          </>
        }
      />
      <JournalTabs selected={selected} />
      {!priced && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          Live prices for some stocks couldn&apos;t be loaded, so those are counted at your cost for now. Refresh in a few minutes.
        </div>
      )}
      {children}
      <p className="mt-6 text-xs text-slate-400">
        Prices from Yahoo Finance, delayed about 15 minutes. Profit on sells uses FIFO (oldest shares sold first). Taxes and charges are not included. For your own records only, not investment advice.
      </p>
    </div>
  );
}
