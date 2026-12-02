import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export default function SetupNeeded() {
  const hasUrl = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(SUPABASE_URL);
  const hasKey = !!SUPABASE_KEY;
  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 p-6">
      <div className="card max-w-lg p-8">
        <h1 className="text-xl font-bold text-navy-900">F3H Member Hub isn&apos;t connected to Supabase yet</h1>
        <p className="mt-2 text-sm text-slate-600">Add these environment variables in Vercel (Settings → Environment Variables), then redeploy:</p>
        <ul className="mt-4 space-y-2 text-sm">
          <li><code className="rounded bg-slate-100 px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_URL</code> {hasUrl ? "✅ set" : "❌ missing or invalid"}</li>
          <li><code className="rounded bg-slate-100 px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (or <code className="rounded bg-slate-100 px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>) {hasKey ? "✅ set" : "❌ missing"}</li>
        </ul>
      </div>
    </div>
  );
}
