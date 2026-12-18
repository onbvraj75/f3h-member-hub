import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { OthersSectorAdmin } from "@/components/admin/OthersSectorAdmin";

export default async function OthersSectorPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("custom_sector").select("symbols, updated_at").eq("id", 1).maybeSingle<{ symbols: string[]; updated_at: string }>();
  return (
    <div>
      <PageHeader title="Others sector" subtitle="Pick up to 5 NSE stocks. Members see them as an extra &quot;Others&quot; sector on the Sectors screen, with the same price, RSI and EMA details." />
      {error ? (
        <div className="card p-6 text-sm text-rose-700">
          The database table for this screen isn&apos;t set up yet. Run the <code>others_sector</code> SQL in Supabase&apos;s SQL editor, then reload this page.
        </div>
      ) : (
        <OthersSectorAdmin initial={data?.symbols ?? []} updatedAt={data?.updated_at ?? null} />
      )}
    </div>
  );
}
