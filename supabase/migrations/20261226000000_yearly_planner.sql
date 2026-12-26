-- Yearly financial planner: one private plan per member per year.
-- Answers are kept as one JSON document. The questions live in the app (src/lib/planner/config.ts),
-- so adding a question needs no database change.
-- Privacy: only the owner can read or change a plan. Admins cannot see it.
-- Re-runnable.

create table if not exists public.planner_plans (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_year int not null check (plan_year between 2020 and 2100),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 300000),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, plan_year)
);

revoke all on public.planner_plans from anon, authenticated;
grant select, insert, update, delete on public.planner_plans to authenticated;
alter table public.planner_plans enable row level security;

drop policy if exists "Owner reads plan" on public.planner_plans;
drop policy if exists "Owner adds plan" on public.planner_plans;
drop policy if exists "Owner edits plan" on public.planner_plans;
drop policy if exists "Owner removes plan" on public.planner_plans;
create policy "Owner reads plan" on public.planner_plans for select to authenticated
  using (user_id = auth.uid());
create policy "Owner adds plan" on public.planner_plans for insert to authenticated
  with check (user_id = auth.uid() and public.is_member());
create policy "Owner edits plan" on public.planner_plans for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_member());
create policy "Owner removes plan" on public.planner_plans for delete to authenticated
  using (user_id = auth.uid());

-- Saves a plan only if it hasn't changed since the caller loaded it (p_seen = the updated_at they last saw,
-- null for a new plan). Returns the new updated_at, or null when another device saved first.
create or replace function public.save_plan(p_year int, p_data jsonb, p_seen timestamptz)
returns timestamptz language plpgsql set search_path = public as $$
declare v_at timestamptz;
begin
  if p_seen is null then
    insert into public.planner_plans (plan_year, data) values (p_year, p_data)
      on conflict (user_id, plan_year) do nothing returning updated_at into v_at;
  else
    update public.planner_plans set data = p_data, updated_at = clock_timestamp()
      where user_id = auth.uid() and plan_year = p_year and updated_at = p_seen returning updated_at into v_at;
  end if;
  return v_at;
end $$;
revoke all on function public.save_plan(int, jsonb, timestamptz) from public, anon;
grant execute on function public.save_plan(int, jsonb, timestamptz) to authenticated;
