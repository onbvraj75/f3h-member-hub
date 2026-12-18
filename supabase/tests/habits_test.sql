-- Behaviour tests for the habit tracker. Run after stub_supabase.sql and the migrations.
-- Dates are worked out from today (India time) so the test runs on any day.
\set ON_ERROR_STOP 0
insert into public.members (full_name, email) values ('Asha H', 'asha.h@example.com'), ('Vikram H', 'vikram.h@example.com'), ('Old H', 'old.h@example.com');
insert into auth.users (id, email) values ('a1111111-0000-0000-0000-000000000001', 'asha.h@example.com'),
  ('b2222222-0000-0000-0000-000000000002', 'vikram.h@example.com');
update public.members set user_id = 'a1111111-0000-0000-0000-000000000001' where email = 'asha.h@example.com';
update public.members set user_id = 'b2222222-0000-0000-0000-000000000002' where email = 'vikram.h@example.com';

create temp table d as select
  date_trunc('week', (now() at time zone 'Asia/Kolkata')::date)::date as this_mon,
  date_trunc('week', (now() at time zone 'Asia/Kolkata')::date)::date - 7 as last_mon,
  date_trunc('week', (now() at time zone 'Asia/Kolkata')::date)::date - 14 as old_mon;
grant select on d to authenticated;

set role authenticated;
select set_config('request.jwt.claim.sub', 'a1111111-0000-0000-0000-000000000001', false);
\echo '--- Asha ticks last week (5 daily on Mon-Fri, 2 weekly) and writes a learning: expect no errors'
insert into public.habit_checks (habit_key, day) select 'follow_plan', last_mon + i from d, generate_series(0, 4) i;
insert into public.habit_checks (habit_key, day) select 'portfolio_review', last_mon from d;
insert into public.habit_checks (habit_key, day) select 'deep_dive', last_mon from d;
insert into public.habit_learnings (week_start, learned, next_step, shared) select last_mon, 'Sizing matters more than picking.', 'Cap any stock at 10%', true from d;
\echo '--- rejected (expect 6 errors): unknown habit, daily on Saturday, weekly not on Monday, two weeks ago, future day, learning two weeks ago'
insert into public.habit_checks (habit_key, day) select 'made_up', last_mon from d;
insert into public.habit_checks (habit_key, day) select 'follow_plan', last_mon + 5 from d;
insert into public.habit_checks (habit_key, day) select 'deep_dive', last_mon + 1 from d;
insert into public.habit_checks (habit_key, day) select 'follow_plan', old_mon from d;
insert into public.habit_checks (habit_key, day) select 'portfolio_review', this_mon + 7 from d;
insert into public.habit_learnings (week_start, learned) select old_mon, 'too late' from d;
\echo '--- Asha sees her own rows: expect 7 checks, 1 learning'
select count(*) as asha_checks from public.habit_checks;
select count(*) as asha_learnings from public.habit_learnings;
\echo '--- Asha cannot write as Vikram (expect 1 error)'
insert into public.habit_checks (user_id, habit_key, day) select 'b2222222-0000-0000-0000-000000000002', 'deep_dive', last_mon from d;

select set_config('request.jwt.claim.sub', 'b2222222-0000-0000-0000-000000000002', false);
\echo '--- Vikram sees none of Asha rows: expect 0, 0'
select count(*) as vikram_sees_checks from public.habit_checks;
select count(*) as vikram_sees_learnings from public.habit_learnings;
\echo '--- Vikram cannot delete or change Asha rows: expect 0 rows touched'
delete from public.habit_checks where habit_key = 'follow_plan';
update public.habit_learnings set learned = 'hacked';
\echo '--- board for last week: expect Asha 5 daily, 2 weekly, has learning'
select full_name, daily_ticks, weekly_ticks, has_learning from public.habit_board((select last_mon from d));
\echo '--- shared learnings: expect Asha''s one'
select full_name, learned from public.shared_learnings(10);

select set_config('request.jwt.claim.sub', 'e5555555-0000-0000-0000-000000000005', false);
\echo '--- a user with no member record: no writes (expect 1 error), empty board and wall'
insert into public.habit_checks (habit_key, day) select 'deep_dive', last_mon from d;
select count(*) as stranger_board from public.habit_board((select last_mon from d));
select count(*) as stranger_wall from public.shared_learnings(10);

select set_config('request.jwt.claim.sub', 'a1111111-0000-0000-0000-000000000001', false);
\echo '--- Asha unshares and edits her learning, untick one day: expect wall empty, 6 checks'
update public.habit_learnings set shared = false, mistake = 'Bought on a tip' where week_start = (select last_mon from d);
delete from public.habit_checks where habit_key = 'follow_plan' and day = (select last_mon from d);
select count(*) as wall_after_unshare from public.shared_learnings(10);
select count(*) as asha_checks_after from public.habit_checks;
reset role;
