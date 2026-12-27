import { PageHeader } from "@/components/ui/PageHeader";
import { Planner } from "@/components/planner/Planner";
import { PLAN_YEAR, TABS } from "@/lib/planner/config";
import { firstName } from "@/lib/hub";
import { getViewer } from "@/lib/viewer";
import { loadPlan } from "@/lib/planner/load";

export const metadata = { title: `${PLAN_YEAR} planner · F3H` };

export default async function PlannerPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const [{ tab }, data, viewer] = await Promise.all([searchParams, loadPlan(), getViewer()]);
  if (data.error)
    return (
      <div>
        <PageHeader title={`${PLAN_YEAR} planner`} />
        <div className="card p-6 text-sm text-rose-700">
          {data.error === "setup"
            ? <>The planner&apos;s database table isn&apos;t set up yet. Run the <code>yearly_planner</code> SQL in Supabase&apos;s SQL editor, then reload this page.</>
            : "Your plan couldn't be loaded. Please reload the page in a moment."}
        </div>
      </div>
    );
  return <Planner initial={data.plan} seen={data.seen} startTab={TABS.find((t) => t.id === tab)?.id ?? "today"} memberName={viewer.member ? firstName(viewer.member.full_name) : ""} />;
}
