"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { PageHeader } from "@/components/ui/PageHeader";

const TABS = [
  { href: "/habits", label: "This week" },
  { href: "/habits/learnings", label: "Learnings" },
];

export function HabitShell({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
  const path = usePathname();
  return (
    <div>
      <PageHeader
        title="Investor habits"
        subtitle="Tick the habits that make a disciplined investor, and write down what you learned each week. Your ticks and notes are private."
        actions={actions}
      />
      <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 sm:inline-flex">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={clsx(
              "whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition",
              path === t.href ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-50",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>
      {children}
    </div>
  );
}

export function HabitsSetupNeeded() {
  return (
    <div className="card p-6 text-sm text-rose-700">
      The habit tracker&apos;s database tables aren&apos;t set up yet. Run the <code>habit_tracker</code> SQL in Supabase&apos;s SQL editor, then reload this page.
    </div>
  );
}
