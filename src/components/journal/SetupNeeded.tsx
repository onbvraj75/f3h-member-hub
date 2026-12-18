export function JournalSetupNeeded() {
  return (
    <div className="card p-6 text-sm text-rose-700">
      The trading journal&apos;s database tables aren&apos;t set up yet. Run the <code>trading_journal</code> SQL in Supabase&apos;s SQL editor, then reload this page.
    </div>
  );
}
