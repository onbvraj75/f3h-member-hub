"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Avatar } from "@/components/ui/Avatar";
import { Logo } from "@/components/ui/Logo";
import { firstName } from "@/lib/hub";

export function Topbar({ name, weekPoints }: { name: string; weekPoints: number }) {
  const router = useRouter();
  async function logout() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/80 backdrop-blur">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-8">
        <div className="lg:hidden">
          <Logo dark={false} />
        </div>
        <div className="hidden text-sm text-slate-500 lg:block">
          Namaste, <span className="font-semibold text-navy-900">{firstName(name)}</span> 🙏
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-full bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white">
            <Sparkles size={14} className="text-gold-400" />
            <span className="tabular-nums">{weekPoints.toLocaleString("en-IN")}</span>
            <span className="text-slate-400">pts this week</span>
          </div>
          <Link href="/profile" title="Profile"><Avatar name={name} size="sm" /></Link>
          <button onClick={logout} className="grid h-9 w-9 place-items-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-navy-900" title="Log out">
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
