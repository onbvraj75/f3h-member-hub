import { createClient } from "@/lib/supabase/server";
import { fetchApps } from "@/lib/queries";
import { AppCard } from "@/components/hub/AppCard";
import { PageHeader } from "@/components/ui/PageHeader";

export default async function AppsPage() {
  const apps = await fetchApps(await createClient());
  const categories = Array.from(new Set(apps.map((a) => a.category)));
  return (
    <div>
      <PageHeader title="Apps" subtitle="Tools and courses included with your F3H membership. More are on the way." />
      {apps.length === 0 ? (
        <p className="card px-6 py-12 text-center text-sm text-slate-500">No apps have been added yet.</p>
      ) : (
        <div className="space-y-10">
          {categories.map((c) => (
            <section key={c}>
              <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">{c}</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {apps.filter((a) => a.category === c).map((a) => <AppCard key={a.id} app={a} />)}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
