"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Mail, ShieldCheck, Trophy, CalendarCheck } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/ui/Logo";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    const clean = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(clean)) return setError("Enter a valid email address.");
    setBusy(true);
    const supabase = createClient();
    const { data: registered, error: checkErr } = await supabase.rpc("is_registered_email", { p_email: clean });
    if (checkErr) {
      setBusy(false);
      console.error("is_registered_email failed", checkErr);
      return setError(`We couldn't reach the server. Please try again. (${checkErr.message || checkErr.code || "unknown error"})`);
    }
    if (!registered) {
      setBusy(false);
      return setError("This email isn't registered with F3H. Please contact the admin.");
    }
    const { error: otpErr } = await supabase.auth.signInWithOtp({ email: clean, options: { shouldCreateUser: true } });
    setBusy(false);
    if (otpErr) return setError(otpErr.message);
    setEmail(clean);
    setStep("code");
    toast.success("Code sent. Check your inbox.");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from your email.");
    setBusy(true);
    const { error: vErr } = await createClient().auth.verifyOtp({ email, token: code, type: "email" });
    setBusy(false);
    if (vErr) return setError("That code is wrong or has expired. Request a new one.");
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-navy-950 p-12 lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-gold-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 -left-24 h-[480px] w-[480px] rounded-full bg-navy-600/40 blur-3xl" />
        <Logo />
        <div className="relative my-auto max-w-md">
          <div className="pill mb-6 bg-gold-500/15 text-gold-300 ring-1 ring-gold-500/30">Members only</div>
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-white">
            Show up. Learn.<br />
            <span className="bg-gradient-to-r from-gold-300 to-gold-500 bg-clip-text text-transparent">Climb the leaderboard.</span>
          </h1>
          <p className="mt-4 text-slate-400">
            Mark your attendance at every Saturday and Monday meeting, earn points, and unlock the F3H toolkit.
          </p>
          <div className="mt-10 grid gap-3">
            {[
              { icon: CalendarCheck, t: "Saturday meeting", d: "250 points" },
              { icon: CalendarCheck, t: "Monday meeting", d: "150 points" },
              { icon: Trophy, t: "Weekly leaderboard", d: "Resets every Monday" },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                <Icon size={18} className="text-gold-400" />
                <div className="flex-1 text-sm font-medium text-white">{t}</div>
                <div className="text-sm font-semibold text-gold-300">{d}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative text-xs text-slate-500">© F3H Community</div>
      </section>

      <section className="flex items-center justify-center bg-slate-50 px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Logo dark={false} />
          </div>
          {step === "email" ? (
            <form onSubmit={sendCode}>
              <h2 className="text-2xl font-bold tracking-tight text-navy-900">Member sign in</h2>
              <p className="mt-1 text-sm text-slate-500">We'll email you a 6-digit code. No password needed.</p>
              <label className="label mt-8" htmlFor="email">Email</label>
              <input id="email" type="email" autoComplete="email" autoFocus className="input" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              {error && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
              <button className="btn-primary mt-6 w-full py-3" disabled={busy}>
                {busy ? <Loader2 className="animate-spin" size={16} /> : <Mail size={16} />} Send code
              </button>
            </form>
          ) : (
            <form onSubmit={verify}>
              <button type="button" onClick={() => { setStep("email"); setCode(""); setError(null); }} className="mb-6 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900">
                <ArrowLeft size={14} /> Use a different email
              </button>
              <h2 className="text-2xl font-bold tracking-tight text-navy-900">Check your email</h2>
              <p className="mt-1 text-sm text-slate-500">
                We sent a 6-digit code to <span className="font-semibold text-navy-900">{email}</span>.
              </p>
              <label className="label mt-8" htmlFor="code">Sign-in code</label>
              <input id="code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} className="input text-center text-2xl font-bold tracking-[0.5em]" placeholder="••••••" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
              {error && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
              <button className="btn-primary mt-6 w-full py-3" disabled={busy}>
                {busy ? <Loader2 className="animate-spin" size={16} /> : <ShieldCheck size={16} />} Verify and sign in
              </button>
              <button type="button" onClick={() => sendCode()} disabled={busy} className="mt-3 w-full text-center text-sm text-slate-500 hover:text-navy-900">
                Didn't get it? Send again
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
