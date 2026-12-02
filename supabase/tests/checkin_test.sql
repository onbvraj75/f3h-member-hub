-- Behaviour tests for the check-in rules. Run after stub_supabase.sql and the migration.
\set ON_ERROR_STOP 0
insert into public.members (full_name, email) values ('Asha Rao', ' Asha@Example.com '), ('Vikram N', 'vikram@example.com'), ('Admin User', 'admin@example.com');
select email from public.members order by email;

-- Non-member sign-up is blocked
insert into auth.users (email) values ('stranger@example.com');

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'asha@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'vikram@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'admin@example.com');
insert into public.user_roles (user_id, role) values ('33333333-3333-3333-3333-333333333333', 'admin');

-- Sessions: one open now, one closed, one future
insert into public.sessions (title, session_type, starts_at, ends_at, checkin_code) values
  ('Open Sat', 'saturday', now() - interval '5 minutes', now() + interval '1 hour', 'abc234'),
  ('Past Mon', 'monday', now() - interval '3 days', now() - interval '3 days' + interval '1 hour', 'PAST22'),
  ('Future Mon', 'monday', now() + interval '2 days', now() + interval '2 days 1 hour', 'FUTR22');
select title, points, checkin_code from public.sessions order by starts_at;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
\echo '--- member cannot read checkin_code'
select checkin_code from public.sessions;
\echo '--- member reads sessions without code'
select title from public.sessions order by starts_at;
\echo '--- member sees only own member row'
select email from public.members;
\echo '--- wrong code / closed / future / good / duplicate'
select public.check_in('ZZZZZZ');
select public.check_in('PAST22');
select public.check_in('FUTR22');
select public.check_in(' abc 234 ');
select public.check_in('ABC234');
\echo '--- member cannot insert attendance directly'
insert into public.attendance (session_id, member_id, points_awarded) select id, public.current_member_id(), 9999 from public.sessions limit 1;
\echo '--- member cannot see code via admin rpc'
select public.admin_session_code((select id from public.sessions limit 1));
\echo '--- leaderboard as member'
select full_name, sessions_attended, points, rank from public.leaderboard(now() - interval '7 days', now() + interval '7 days');

select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
\echo '--- admin marks Vikram for past session'
select public.admin_mark_attendance((select id from public.sessions where title='Past Mon'), (select id from public.members where email='vikram@example.com'));
select full_name, points, rank from public.leaderboard();
select m.full_name, s.attended, s.total_sessions, s.current_streak, s.early_bird, s.total_points from public.member_stats() s join public.members m on m.id = s.member_id order by 1;
\echo '--- admin reads code'
select public.admin_session_code((select id from public.sessions where title='Open Sat'));
reset role;
set role anon;
\echo '--- anon'
select public.is_registered_email('ASHA@example.com'), public.is_registered_email('nobody@x.com');
select count(*) from public.members;
select public.leaderboard();

reset role;
\echo '--- admin off leaderboard; member renames self'
update public.members set on_leaderboard = false where email = 'admin@example.com';
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select public.update_my_name('  Vikram   Nair ');
select public.update_my_name('x');
select full_name, points, rank from public.leaderboard();
