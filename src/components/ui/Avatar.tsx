import { initials } from "@/lib/hub";
import clsx from "clsx";

const TONES = [
  "bg-navy-700 text-white",
  "bg-gold-500 text-navy-950",
  "bg-emerald-600 text-white",
  "bg-sky-600 text-white",
  "bg-rose-600 text-white",
  "bg-violet-600 text-white",
];

function tone(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

export function Avatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  const s = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-14 w-14 text-lg", xl: "h-20 w-20 text-2xl" }[size];
  return (
    <div className={clsx("grid shrink-0 place-items-center rounded-full font-bold ring-2 ring-white", s, tone(name), className)}>
      {initials(name)}
    </div>
  );
}
