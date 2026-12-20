"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, Lock, X } from "lucide-react";
import { UTM_KEYS, validateRegistration, type FieldErrors } from "@/lib/landing/register";
import { Countdown } from "./Countdown";
import { track } from "./pixel";

interface RegisterApi {
  open: (from: string) => void;
}

const RegisterContext = createContext<RegisterApi | null>(null);

function useRegister() {
  const ctx = useContext(RegisterContext);
  if (!ctx) throw new Error("useRegister must be used inside <RegisterProvider>");
  return ctx;
}

interface ClassInfo {
  startIso: string;
  dateLabel: string;
  timeLabel: string;
}

/** Wraps the page: every <CtaButton> opens the same sign-up form. */
export function RegisterProvider({
  children,
  variant,
  info,
  courseUrl,
}: {
  children: React.ReactNode;
  variant: string;
  info: ClassInfo;
  courseUrl: string;
}) {
  const [isOpen, setOpen] = useState(false);
  const open = useCallback((from: string) => {
    setOpen(true);
    track("ViewContent", { content_name: "register_form", content_category: from });
  }, []);
  return (
    <RegisterContext.Provider value={{ open }}>
      {children}
      <StickyBar info={info} />
      {isOpen && <RegisterModal onClose={() => setOpen(false)} variant={variant} info={info} courseUrl={courseUrl} />}
    </RegisterContext.Provider>
  );
}

export function CtaButton({
  from,
  children = "Free Seat Reserve చేసుకోండి",
  className = "",
  size = "lg",
}: {
  from: string;
  children?: React.ReactNode;
  className?: string;
  size?: "lg" | "md";
}) {
  const { open } = useRegister();
  return (
    <button
      type="button"
      onClick={() => open(from)}
      className={`group inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600 font-bold text-navy-950 shadow-[0_8px_30px_rgba(224,165,38,0.35)] transition hover:brightness-105 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold-300/50 ${
        size === "lg" ? "w-full max-w-md px-8 py-4 text-lg" : "px-5 py-2.5 text-sm"
      } ${className}`}
    >
      {children}
      <ArrowRight className="h-5 w-5 transition group-hover:translate-x-0.5" aria-hidden />
    </button>
  );
}

/** Bottom bar that appears once the hero button has scrolled away. */
function StickyBar({ info }: { info: ClassInfo }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 640);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-navy-950/95 px-4 py-3 backdrop-blur transition-transform duration-300 ${
        show ? "translate-y-0" : "translate-y-full"
      }`}
      aria-hidden={!show}
    >
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <div className="min-w-0 text-white">
          <div className="text-xs font-semibold uppercase tracking-wide text-gold-300">FREE Live Class</div>
          <div className="truncate text-sm text-white/80">
            {info.dateLabel.split(",")[0]} · {info.timeLabel} · <Countdown startIso={info.startIso} compact />
          </div>
        </div>
        <CtaButton from="sticky_bar" size="md" className="shrink-0">
          Register
        </CtaButton>
      </div>
    </div>
  );
}

function readUtm(): Record<string, string> {
  const p = new URLSearchParams(window.location.search);
  const out: Record<string, string> = {};
  for (const k of UTM_KEYS) {
    const v = p.get(k);
    if (v) out[k] = v;
  }
  return out;
}

type Phase = { kind: "form" } | { kind: "saving" } | { kind: "done"; graphy: string };

function RegisterModal({
  onClose,
  variant,
  info,
  courseUrl,
}: {
  onClose: () => void;
  variant: string;
  info: ClassInfo;
  courseUrl: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [company, setCompany] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "form" });
  // One id per attempt: a retry after a network error reuses it, so the server saves once.
  const eventId = useRef<string>(crypto.randomUUID());
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstField.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validateRegistration({ name, email, phone, consent });
    setErrors(errs);
    setServerError(null);
    if (Object.keys(errs).length) return;
    setPhase({ kind: "saving" });
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          consent,
          company,
          eventId: eventId.current,
          variant,
          utm: readUtm(),
          pageUrl: window.location.href.split("#")[0],
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; graphy?: string; fields?: FieldErrors };
      if (!res.ok || !data.ok) {
        if (data.fields) setErrors(data.fields);
        setServerError(data.fields ? null : "Save కాలేదు. ఒక్క నిమిషం తర్వాత మళ్ళీ try చేయండి.");
        setPhase({ kind: "form" });
        return;
      }
      // Only a saved sign-up counts as a registration for Meta.
      track("CompleteRegistration", { content_name: "free_live_class", status: "registered", variant }, eventId.current);
      setPhase({ kind: "done", graphy: data.graphy ?? "failed" });
    } catch {
      setServerError("Network problem. Internet check చేసి మళ్ళీ try చేయండి.");
      setPhase({ kind: "form" });
    }
  }

  const enrolled = phase.kind === "done" && (phase.graphy === "enrolled" || phase.graphy === "already_enrolled");

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-title"
    >
      <div className="relative max-h-[92dvh] w-full max-w-md animate-rise overflow-y-auto rounded-t-3xl bg-white p-6 text-slate-900 shadow-2xl sm:rounded-3xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        {phase.kind === "done" ? (
          <div className="py-2 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" aria-hidden />
            <h2 id="register-title" className="mt-4 font-display text-2xl font-bold">
              మీ seat confirm అయింది!
            </h2>
            <p className="mt-2 text-slate-600">
              {info.dateLabel} · {info.timeLabel}
            </p>
            <p className="mt-4 text-sm text-slate-600">
              {enrolled
                ? "Zoom join link మీ email కి వస్తుంది. Class కి ముందు WhatsApp లో reminder పంపిస్తాం."
                : "ఒక చివరి step: క్రింది button నొక్కి మీ free class access ని complete చేయండి. అక్కడే Zoom link వస్తుంది."}
            </p>
            {enrolled ? (
              <button type="button" onClick={onClose} className="btn-primary mt-6 w-full py-3 text-base">
                సరే, Sunday కలుద్దాం
              </button>
            ) : (
              <a href={courseUrl} target="_blank" rel="noopener" className="btn-gold mt-6 w-full py-3 text-base">
                Class access complete చేయండి
              </a>
            )}
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <div className="text-xs font-bold uppercase tracking-wider text-gold-600">Free Live Class</div>
            <h2 id="register-title" className="mt-1 font-display text-2xl font-bold leading-tight">
              మీ Free Seat Reserve చేసుకోండి
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {info.dateLabel} · {info.timeLabel} · Zoom
            </p>

            <div className="mt-5 space-y-4">
              <Field label="పూర్తి పేరు" error={errors.name}>
                <input
                  ref={firstField}
                  className="input py-3 text-base"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                />
              </Field>
              <Field label="WhatsApp number" error={errors.phone}>
                <div className="flex">
                  <span className="inline-flex items-center rounded-l-xl border border-r-0 border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-600">
                    +91
                  </span>
                  <input
                    className="input rounded-l-none py-3 text-base"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98765 43210"
                  />
                </div>
              </Field>
              <Field label="Email (Zoom link కోసం)" error={errors.email}>
                <input
                  className="input py-3 text-base"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                />
              </Field>
              {/* Honeypot for bots; hidden from people and screen readers. */}
              <input
                tabIndex={-1}
                autoComplete="off"
                aria-hidden
                className="absolute left-[-9999px] h-0 w-0 opacity-0"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                name="company"
              />
              <label className="flex items-start gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-navy-900"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <span>Class link, reminders WhatsApp / email లో పంపడానికి అనుమతిస్తున్నాను.</span>
              </label>
              {errors.consent && <p className="-mt-2 text-xs font-medium text-rose-600">{errors.consent}</p>}
            </div>

            {serverError && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{serverError}</p>}

            <button
              type="submit"
              disabled={phase.kind === "saving"}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600 px-6 py-4 text-lg font-bold text-navy-950 transition hover:brightness-105 disabled:opacity-70"
            >
              {phase.kind === "saving" ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Saving…
                </>
              ) : (
                <>
                  Reserve My Free Seat <ArrowRight className="h-5 w-5" aria-hidden />
                </>
              )}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-400">
              <Lock className="h-3.5 w-3.5" aria-hidden /> మీ details ఎవరితోనూ share చేయం.{" "}
              <a href="/class/privacy" className="underline">
                Privacy
              </a>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs font-medium text-rose-600">{error}</span>}
    </label>
  );
}
