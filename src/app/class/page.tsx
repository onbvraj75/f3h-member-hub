import type { Metadata } from "next";
import Image from "next/image";
import { CalendarDays, Check, Clock, Gift, Languages, MonitorPlay, Quote, X } from "lucide-react";
import { Countdown } from "@/components/landing/Countdown";
import { CtaButton, RegisterProvider } from "@/components/landing/Register";
import {
  BONUSES,
  CLASS_FACTS,
  DISCLAIMER,
  FAQ,
  FIT,
  GIFT_LINE,
  HOST,
  LEARN,
  MISSION,
  PROBLEMS,
  SITE,
  TESTIMONIALS,
  TRUST_STATS,
  WALKAWAY,
  pickHeadline,
} from "@/lib/landing/content";
import { formatClassDate, formatClassTime, upcomingClass } from "@/lib/landing/schedule";

export const dynamic = "force-dynamic";

const TITLE = "Free Telugu Live Class: Family Financial Plan | Family Financial Freedom";
// Typed out on purpose: Meta pulls this into ad link previews, so it must stay education-only.
const DESCRIPTION =
  "Free 90-minute Telugu live class on Zoom with M. P. Raju: the 3S money habit, a 10-year family financial plan and free AI tools for planning. Financial education only.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    siteName: SITE.brand,
    images: [{ url: "/landing/og.png", width: 1200, height: 630, alt: "Free Telugu live class: Family Financial Plan" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/landing/og.png"] },
  robots: { index: true, follow: true },
};

export default async function ClassPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const headline = pickHeadline(params.v);
  const variant = (Array.isArray(params.v) ? params.v[0] : params.v) ?? "plan";
  const slot = upcomingClass();
  const info = {
    startIso: slot.start.toISOString(),
    dateLabel: formatClassDate(slot.start),
    timeLabel: formatClassTime(slot.start),
  };
  const testimonials = TESTIMONIALS.filter((t) => t.show);

  return (
    <RegisterProvider variant={variant} info={info} courseUrl={SITE.graphyCourseUrl}>
      <main className="pb-24">
        {/* 1. Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(42,71,144,0.55),transparent_60%)]" />
          <div className="relative mx-auto max-w-4xl px-5 pb-12 pt-5 text-center sm:pt-10">
            <div className="flex items-center justify-center gap-2">
              <Image src="/landing/logo.png" alt="" width={36} height={36} className="rounded-full" priority />
              <span className="font-display text-sm font-semibold tracking-wide text-white/80">{SITE.brand}</span>
            </div>
            <div className="mt-6 inline-flex rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm font-semibold text-white">
              FREE 90-min Live Class · తెలుగులో
            </div>
            <h1 className="mx-auto mt-5 max-w-3xl font-display text-[1.85rem] font-extrabold leading-[1.25] sm:text-5xl sm:leading-[1.2]">
              {headline.before}
              <span className="text-gold-300">{headline.highlight}</span>
              {headline.after}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-white/75 sm:text-lg">{headline.sub}</p>
            <p className="mt-4 text-sm font-semibold text-gold-200 sm:text-base">{GIFT_LINE}</p>

            <div className="mx-auto mt-6 grid max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
              <Fact icon={<CalendarDays className="h-5 w-5" />} label="Date" value={info.dateLabel.replace(",", "")} />
              <Fact icon={<Clock className="h-5 w-5" />} label="Time" value={info.timeLabel} />
              <Fact icon={<Languages className="h-5 w-5" />} label="Language" value={CLASS_FACTS.language} />
              <Fact icon={<MonitorPlay className="h-5 w-5" />} label="Duration" value={`${CLASS_FACTS.durationLabel} · Zoom`} />
            </div>

            <div className="mt-6 flex flex-col items-center gap-4">
              <CtaButton from="hero" />
              <Countdown startIso={info.startIso} />
            </div>
          </div>
        </section>

        {/* 2. Trust strip */}
        <section className="border-y border-white/10 bg-navy-900/60">
          <div className="mx-auto grid max-w-4xl grid-cols-3 divide-x divide-white/10 px-2 py-5 text-center">
            {TRUST_STATS.map((s) => (
              <div key={s.label} className="px-2">
                <div className="font-display text-xl font-bold text-gold-300 sm:text-2xl">{s.value}</div>
                <div className="text-xs text-white/60 sm:text-sm">{s.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Problem mirror */}
        <Section>
          <H2>{PROBLEMS.title}</H2>
          <div className="mx-auto mt-8 max-w-2xl space-y-3">
            {PROBLEMS.lines.map((l) => (
              <p key={l} className="rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 text-left text-white/85">
                {l}
              </p>
            ))}
          </div>
          <p className="mt-6 font-display text-xl font-bold text-gold-300">{PROBLEMS.closing}</p>
          <Cta from="problem" />
        </Section>

        {/* 4. What you'll learn */}
        <Section tint>
          <H2>{LEARN.title}</H2>
          <p className="mx-auto mt-3 max-w-2xl text-white/70">{LEARN.intro}</p>
          <div className="mx-auto mt-10 grid max-w-5xl gap-6 text-left md:grid-cols-3">
            {LEARN.cards.map((c, i) => (
              <div key={c.title} className="relative rounded-3xl bg-navy-800 p-6 pt-12 shadow-xl">
                <span className="absolute left-0 top-0 rounded-br-2xl rounded-tl-3xl bg-gold-400 px-5 py-2 font-display text-sm font-bold text-navy-950">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="font-display text-xl font-bold leading-snug text-gold-200">{c.title}</h3>
                <p className="mt-3 leading-relaxed text-white/80">{c.body}</p>
              </div>
            ))}
          </div>
          <Cta from="learn" />
        </Section>

        {/* 5. Who it's for */}
        <Section>
          <H2>{FIT.title}</H2>
          <div className="mx-auto mt-10 grid max-w-4xl gap-6 text-left md:grid-cols-2">
            <div className="rounded-3xl border border-emerald-400/30 bg-emerald-400/[0.06] p-6">
              <h3 className="font-display text-lg font-bold text-emerald-300">మీ కోసమే, ఒకవేళ…</h3>
              <ul className="mt-4 space-y-3">
                {FIT.yes.map((t) => (
                  <li key={t} className="flex gap-3 text-white/85">
                    <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden /> {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl border border-rose-400/30 bg-rose-400/[0.06] p-6">
              <h3 className="font-display text-lg font-bold text-rose-300">మీ కోసం కాదు, ఒకవేళ…</h3>
              <ul className="mt-4 space-y-3">
                {FIT.no.map((t) => (
                  <li key={t} className="flex gap-3 text-white/85">
                    <X className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden /> {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <Cta from="fit" />
        </Section>

        {/* 6. Host */}
        <Section tint>
          <div className="mx-auto grid max-w-5xl items-center gap-10 text-left md:grid-cols-[2fr_3fr]">
            <div className="relative mx-auto aspect-square w-64 overflow-hidden rounded-3xl ring-4 ring-gold-400/40 sm:w-80">
              <Image src={HOST.photo} alt={HOST.name} fill sizes="320px" className="object-cover" />
            </div>
            <div>
              <div className="text-sm font-bold uppercase tracking-wider text-gold-300">Meet your host</div>
              <h2 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">{HOST.name}</h2>
              <div className="text-white/60">{HOST.role}</div>
              <div className="mt-5 space-y-3 leading-relaxed text-white/85">
                {HOST.story.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </div>
          </div>
          <Cta from="host" />
        </Section>

        {/* 7. Testimonials: hidden until at least one real story is switched on in content.ts */}
        {testimonials.length > 0 && (
          <Section>
            <H2>వాళ్ల మాటల్లోనే</H2>
            <div className="mx-auto mt-10 grid max-w-5xl gap-6 text-left md:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.name} className="flex flex-col rounded-3xl bg-white p-6 text-slate-800 shadow-xl">
                  {t.youtubeId && (
                    <div className="mb-4 aspect-video overflow-hidden rounded-2xl">
                      <iframe
                        className="h-full w-full"
                        src={`https://www.youtube-nocookie.com/embed/${t.youtubeId}`}
                        title={`${t.name} video`}
                        loading="lazy"
                        allow="encrypted-media; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  )}
                  <Quote className="h-6 w-6 text-gold-500" aria-hidden />
                  <blockquote className="mt-2 flex-1 leading-relaxed">{t.quote}</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    {t.photo && (
                      <Image src={t.photo} alt="" width={44} height={44} className="h-11 w-11 rounded-full object-cover" />
                    )}
                    <div>
                      <div className="font-bold">{t.name}</div>
                      <div className="text-sm text-slate-500">{t.meta}</div>
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
            <p className="mt-4 text-xs text-white/40">Individual learning experiences. Not typical or guaranteed outcomes.</p>
            <Cta from="testimonials" />
          </Section>
        )}

        {/* 8. Bonuses */}
        <Section tint={testimonials.length === 0 ? false : true}>
          <div className="inline-flex items-center gap-2 rounded-full bg-gold-400/15 px-4 py-1.5 text-sm font-bold text-gold-300">
            <Gift className="h-4 w-4" aria-hidden /> {BONUSES.note}
          </div>
          <H2 className="mt-4">{BONUSES.title}</H2>
          <div className="mx-auto mt-10 grid max-w-5xl gap-6 text-left md:grid-cols-3">
            {BONUSES.items.map((b, i) => (
              <div key={b.title} className="rounded-3xl border border-gold-400/30 bg-gradient-to-b from-gold-400/10 to-transparent p-6">
                <div className="text-xs font-bold uppercase tracking-wider text-gold-300">Bonus {String(i + 1).padStart(2, "0")}</div>
                <h3 className="mt-2 font-display text-lg font-bold">{b.title}</h3>
                <p className="mt-2 text-white/75">{b.body}</p>
              </div>
            ))}
          </div>
          <Cta from="bonuses" />
        </Section>

        {/* 9. Walk away with */}
        <Section tint={testimonials.length === 0}>
          <H2>{WALKAWAY.title}</H2>
          <ul className="mx-auto mt-10 grid max-w-4xl gap-4 text-left sm:grid-cols-2">
            {WALKAWAY.items.map((t) => (
              <li key={t} className="flex gap-3 rounded-2xl bg-white/[0.04] p-4 text-white/90">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-400 text-navy-950">
                  <Check className="h-4 w-4" aria-hidden />
                </span>
                {t}
              </li>
            ))}
          </ul>
          <Cta from="walkaway" />
        </Section>

        {/* 10. Mission */}
        <section className="bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950 px-5 py-16 text-center">
          <div className="text-sm font-bold uppercase tracking-wider text-gold-300">{MISSION.eyebrow}</div>
          <h2 className="mx-auto mt-3 max-w-3xl font-display text-3xl font-extrabold leading-snug sm:text-4xl">{MISSION.title}</h2>
          <p className="mx-auto mt-4 max-w-2xl leading-relaxed text-white/75">{MISSION.body}</p>
        </section>

        {/* 11. FAQ */}
        <Section>
          <H2>మీ ప్రశ్నలు, మా సమాధానాలు</H2>
          <div className="mx-auto mt-8 max-w-3xl space-y-3 text-left">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 open:bg-white/[0.07]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {f.q}
                  <span className="text-gold-300 transition group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 leading-relaxed text-white/75">{f.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-12">
            <p className="font-display text-2xl font-bold">ఒక్క Sunday morning. మీ కుటుంబం కోసం.</p>
            <p className="mt-2 text-white/60">
              {info.dateLabel} · {info.timeLabel} · Free
            </p>
            <div className="mt-6 flex justify-center">
              <CtaButton from="final" />
            </div>
          </div>
        </Section>
      </main>

      {/* 12. Footer */}
      <footer id="disclaimer" className="border-t border-white/10 bg-black/30 px-5 pb-28 pt-10 text-sm text-white/50">
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="font-display font-semibold text-white/80">
            {SITE.brand} · {SITE.tagline}
          </div>
          <p className="leading-relaxed">{DISCLAIMER}</p>
          <p>
            {SITE.address} ·{" "}
            <a className="underline" href={`mailto:${SITE.contactEmail}`}>
              {SITE.contactEmail}
            </a>{" "}
            ·{" "}
            <a className="underline" href="/class/privacy">
              Privacy
            </a>
          </p>
          <p>
            This site is not part of the Facebook website or Meta Platforms, Inc. © {new Date().getFullYear()} {SITE.brand}.
          </p>
        </div>
      </footer>
    </RegisterProvider>
  );
}

function Section({ children, tint = false }: { children: React.ReactNode; tint?: boolean }) {
  return (
    <section className={`px-5 py-16 text-center sm:py-20 ${tint ? "bg-navy-900/70" : ""}`}>
      {children}
    </section>
  );
}

function H2({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <h2 className={`mx-auto max-w-3xl font-display text-3xl font-extrabold leading-snug sm:text-4xl ${className}`}>{children}</h2>;
}

function Cta({ from }: { from: string }) {
  return (
    <div className="mt-10 flex justify-center">
      <CtaButton from={from} />
    </div>
  );
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3">
      <div className="flex items-center justify-center gap-1.5 text-gold-300">
        {icon}
        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">{label}</span>
      </div>
      <div className="mt-1.5 text-sm font-bold leading-snug text-white sm:text-[15px]">{value}</div>
    </div>
  );
}
