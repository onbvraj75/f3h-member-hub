"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const TABS = [
  { href: "/journal", label: "Overview" },
  { href: "/journal/holdings", label: "Holdings" },
  { href: "/journal/sectors", label: "Sectors" },
  { href: "/journal/entries", label: "Entries" },
];

export function JournalTabs({ selected }: { selected: string }) {
  const path = usePathname();
  const q = selected !== "all" ? `?p=${selected}` : "";
  return (
    <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 sm:inline-flex">
      {TABS.map((t) => {
        const active = t.href === "/journal" ? path === "/journal" : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href + q}
            className={clsx(
              "whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition",
              active ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-50",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
