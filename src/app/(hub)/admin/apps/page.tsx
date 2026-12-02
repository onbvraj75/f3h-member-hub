import { createClient } from "@/lib/supabase/server";
import { fetchApps } from "@/lib/queries";
import { PageHeader } from "@/components/ui/PageHeader";
import { AppsAdmin } from "@/components/admin/AppsAdmin";

export default async function AdminAppsPage() {
  const apps = await fetchApps(await createClient(), true);
  return (
    <div>
      <PageHeader title="App registry" subtitle="Plug your other apps into the hub. Set a URL and mark an app Live when it's ready." />
      <AppsAdmin apps={apps} />
    </div>
  );
}
