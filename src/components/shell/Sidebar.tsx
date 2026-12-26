"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { ADMIN_NAV, MEMBER_NAV } from "./nav";

function Item({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof ShieldCheck; active: boolean }) {
  return (
    <Link
      href={href}
      className={clsx(
        "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
        active ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white",
      )}
    >
      <span className={clsx("h-5 w-1 rounded-full transition", active ? "bg-gold-500" : "bg-transparent")} />
      <Icon size={18} className={active ? "text-gold-400" : ""} />
      {label}
    </Link>
  );
}

export function Sidebar({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const isActive = (href: string) => path === href || path.startsWith(href + "/");
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-navy-950 px-4 py-6 lg:flex">
      <div className="px-2">
        <Logo />
      </div>
      <nav className="mt-10 flex flex-1 flex-col gap-1">
        <div className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Member</div>
        {MEMBER_NAV.map((n) => (
          <Item key={n.href} {...n} active={isActive(n.href)} />
        ))}
        {isAdmin && (
          <>
            <div className="mb-2 mt-8 flex items-center gap-1.5 px-3 text-[11px] font-semibold uppercase tracking-widest text-slate-500">
              <ShieldCheck size={12} /> Admin
            </div>
            {ADMIN_NAV.map((n) => (
              <Item key={n.href} {...n} active={isActive(n.href)} />
            ))}
          </>
        )}
      </nav>
      <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-slate-400">
        <div className="font-semibold text-white">Saturday 250 · Monday 150</div>
        Show up to every meeting to climb the weekly leaderboard.
      </div>
    </aside>
  );
}

export function MobileNav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  // Phone bar: Apps and the planner stay reachable from the dashboard, and Profile from the avatar in the top bar. Admins get a 7th slot.
  const core = MEMBER_NAV.filter((n) => n.href !== "/apps" && n.href !== "/planner" && n.href !== "/profile");
  const items = isAdmin ? [...core, { ...ADMIN_NAV[0], label: "Admin" }] : core;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 grid border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
      {items.map(({ href, label, icon: Icon }) => {
        const active = path === href || path.startsWith(href + "/") || (label === "Admin" && path.startsWith("/admin"));
        return (
          <Link key={href} href={href} className={clsx("flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium", active ? "text-navy-900" : "text-slate-400")}>
            <Icon size={20} className={active ? "text-gold-600" : ""} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
