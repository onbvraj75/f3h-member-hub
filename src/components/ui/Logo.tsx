export function Logo({ subtitle = "Member Hub", dark = true }: { subtitle?: string; dark?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-600 text-sm font-black tracking-tight text-navy-950 shadow-lg shadow-gold-500/20">
        F3H
      </div>
      <div className="leading-tight">
        <div className={`text-[15px] font-bold ${dark ? "text-white" : "text-navy-900"}`}>F3H</div>
        <div className={`text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>{subtitle}</div>
      </div>
    </div>
  );
}
