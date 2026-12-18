"use client";
import { usePathname, useRouter } from "next/navigation";
import { Briefcase } from "lucide-react";
import type { Portfolio } from "@/lib/journal/load";

export function PortfolioSwitcher({ portfolios, selected }: { portfolios: Portfolio[]; selected: string }) {
  const router = useRouter();
  const path = usePathname();
  if (portfolios.length < 2) return null;
  return (
    <label className="relative flex items-center">
      <Briefcase size={16} className="pointer-events-none absolute left-3 text-slate-400" />
      <span className="sr-only">Portfolio</span>
      <select
        className="input w-auto py-2.5 pl-9 pr-8"
        value={selected}
        onChange={(e) => router.push(e.target.value === "all" ? path : `${path}?p=${e.target.value}`)}
      >
        <option value="all">All portfolios</option>
        {portfolios.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
    </label>
  );
}
