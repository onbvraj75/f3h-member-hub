import type { Metadata } from "next";
import { SITE } from "@/lib/landing/content";

export const metadata: Metadata = { title: `Privacy | ${SITE.brand}`, robots: { index: false } };

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-14 leading-relaxed text-white/80">
      <a href="/class" className="text-sm text-gold-300 underline">
        ← Back to the class page
      </a>
      <h1 className="mt-6 font-display text-3xl font-bold text-white">Privacy notice</h1>
      <div className="mt-6 space-y-4">
        <p>
          When you register for the free live class, {SITE.brand} collects your name, email address and WhatsApp number,
          and the link details (such as the ad campaign) that brought you to the page.
        </p>
        <p>
          We use them only to send you the class link, reminders and related class updates by email and WhatsApp, and to
          give you access to the free class materials on our learning platform (Graphy). We do not sell or share your
          details with anyone else.
        </p>
        <p>
          This page uses the Meta pixel to measure which ads bring sign-ups. You can limit this through your Facebook ad
          settings or your browser&apos;s tracking protection.
        </p>
        <p>
          To stop messages or to have your details deleted, write to{" "}
          <a className="text-gold-300 underline" href={`mailto:${SITE.contactEmail}`}>
            {SITE.contactEmail}
          </a>
          .
        </p>
      </div>
    </main>
  );
}
