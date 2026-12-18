-- Investor habit tracker: members tick good investing habits and write a weekly learning.
-- Daily habits are ticked for market days (Monday to Friday). Weekly habits are ticked once per week,
-- stored against that week's Monday. Weeks run Monday to Sunday, India time, like the leaderboard.
-- Members can fill in this week and last week, never future days.
-- Privacy: ticks and learnings belong to one member. Other members see only each member's weekly
-- habit points (habit_board) and learnings the author chose to share (shared_learnings).
-- Re-runnable.

-- The habit list lives in the app (src/lib/habits/config.ts). Keep these two lists in step with it.
create or replace function public.habit_kind(p_key text)
returns text language sql immutable as $$
  select case
    when p_key in ('follow_plan', 'log_trades', 'learn_20', 'risk_rules', 'limit_screen') then 'daily'
    when p_key in ('portfolio_review', 'deep_dive', 'invest_savings') then 'weekly'
  end
$$;

-- Today and the earliest day a member may still fill in (Monday of last week), in India time.
create or replace function public.habit_today()
returns date language sql stable as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;
create or replace function public.habit_open_from()
returns date language sql stable as $$
  select date_trunc('week', public.habit_today())::date - 7
$$;

create table if not exists public.habit_checks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_key text not null check (public.habit_kind(habit_key) is not null),
  day date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, habit_key, day),
  constraint habit_check_day check (
    case public.habit_kind(habit_key)
      when 'daily' then extract(isodow from day) between 1 and 5
      when 'weekly' then extract(isodow from day) = 1
      else false
    end
  )
);
create index if not exists habit_checks_day_idx on public.habit_checks (day);

create table if not exists public.habit_learnings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  learned text not null check (char_length(trim(learned)) between 1 and 1500),
  mistake text check (mistake is null or char_length(mistake) <= 1000),
  next_step text check (next_step is null or char_length(next_step) <= 500),
  shared boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, week_start)
);
create index if not exists habit_learnings_shared_idx on public.habit_learnings (week_start desc) where shared;

revoke all on public.habit_checks, public.habit_learnings from anon, authenticated;
grant select, insert, update, delete on public.habit_checks, public.habit_learnings to authenticated;
alter table public.habit_checks enable row level security;
alter table public.habit_learnings enable row level security;

drop policy if exists "Owner reads habit checks" on public.habit_checks;
drop policy if exists "Owner adds habit checks" on public.habit_checks;
drop policy if exists "Owner removes habit checks" on public.habit_checks;
drop policy if exists "Owner reads learnings" on public.habit_learnings;
drop policy if exists "Owner adds learnings" on public.habit_learnings;
drop policy if exists "Owner edits learnings" on public.habit_learnings;
drop policy if exists "Owner removes learnings" on public.habit_learnings;

create policy "Owner reads habit checks" on public.habit_checks for select to authenticated
  using (user_id = auth.uid());
create policy "Owner adds habit checks" on public.habit_checks for insert to authenticated
  with check (user_id = auth.uid() and public.is_member()
    and day between public.habit_open_from() and public.habit_today());
create policy "Owner removes habit checks" on public.habit_checks for delete to authenticated
  using (user_id = auth.uid() and day between public.habit_open_from() and public.habit_today());

create policy "Owner reads learnings" on public.habit_learnings for select to authenticated
  using (user_id = auth.uid());
create policy "Owner adds learnings" on public.habit_learnings for insert to authenticated
  with check (user_id = auth.uid() and public.is_member()
    and week_start between public.habit_open_from() and public.habit_today());
create policy "Owner edits learnings" on public.habit_learnings for update to authenticated
  using (user_id = auth.uid() and week_start >= public.habit_open_from())
  with check (user_id = auth.uid() and week_start between public.habit_open_from() and public.habit_today());
-- Old learnings can't be edited, but a member may delete their own at any time.
create policy "Owner removes learnings" on public.habit_learnings for delete to authenticated
  using (user_id = auth.uid());

-- Weekly board: counts only, no habit names or learning text. Points are worked out in the app.
create or replace function public.habit_board(p_week date)
returns table (member_id uuid, full_name text, daily_ticks bigint, weekly_ticks bigint, has_learning boolean)
language sql stable security definer set search_path = public as $$
  select m.id, m.full_name,
    (select count(*) from public.habit_checks c
      where c.user_id = m.user_id and public.habit_kind(c.habit_key) = 'daily'
        and c.day between p_week and p_week + 4),
    (select count(*) from public.habit_checks c
      where c.user_id = m.user_id and public.habit_kind(c.habit_key) = 'weekly' and c.day = p_week),
    exists (select 1 from public.habit_learnings l where l.user_id = m.user_id and l.week_start = p_week)
  from public.members m
  where public.is_member() and m.is_active and m.user_id is not null
    and (exists (select 1 from public.habit_checks c where c.user_id = m.user_id and c.day between p_week and p_week + 6)
      or exists (select 1 from public.habit_learnings l where l.user_id = m.user_id and l.week_start = p_week))
$$;

-- Learnings that their authors chose to share with all members, newest first.
create or replace function public.shared_learnings(p_limit int default 30)
returns table (member_id uuid, full_name text, week_start date, learned text, mistake text, next_step text, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.full_name, l.week_start, l.learned, l.mistake, l.next_step, l.updated_at
  from public.habit_learnings l
  join public.members m on m.user_id = l.user_id and m.is_active
  where l.shared and public.is_member()
  order by l.week_start desc, l.updated_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100)
$$;

revoke all on function public.habit_board(date), public.shared_learnings(int) from public, anon;
grant execute on function public.habit_board(date), public.shared_learnings(int) to authenticated;
grant execute on function public.habit_kind(text), public.habit_today(), public.habit_open_from() to authenticated;
