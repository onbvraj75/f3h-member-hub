-- Behaviour tests for the yearly planner. Run after stub_supabase.sql and the migrations.
\set ON_ERROR_STOP 0
insert into public.members (full_name, email) values ('Asha P', 'asha.p@example.com'), ('Vikram P', 'vikram.p@example.com');
insert into auth.users (id, email) values ('a1111111-0000-0000-0000-0000000000a1', 'asha.p@example.com'), ('b2222222-0000-0000-0000-0000000000b2', 'vikram.p@example.com');
update public.members set user_id = 'a1111111-0000-0000-0000-0000000000a1' where email = 'asha.p@example.com';
update public.members set user_id = 'b2222222-0000-0000-0000-0000000000b2' where email = 'vikram.p@example.com';

set role authenticated;
select set_config('request.jwt.claim.sub', 'a1111111-0000-0000-0000-0000000000a1', false);
\echo '--- Asha saves a new plan, then edits it: expect t, t'
select public.save_plan(2027, '{"fields":{"b_salary":1}}', null) is not null as created;
select public.save_plan(2027, '{"fields":{"b_salary":2}}', (select updated_at from public.planner_plans)) is not null as edited;
\echo '--- an old copy cannot overwrite it, nor can a second "new" save: expect t, t, then 2'
select public.save_plan(2027, '{"fields":{"b_salary":9}}', '2026-01-01') is null as stale_refused;
select public.save_plan(2027, '{"fields":{"b_salary":9}}', null) is null as second_new_refused;
select data->'fields'->>'b_salary' as salary from public.planner_plans;
\echo '--- rejected (expect 3 errors): not an object, too big, writing as Vikram'
select public.save_plan(2028, '[]', null);
select public.save_plan(2028, jsonb_build_object('x', repeat('a', 300001)), null);
insert into public.planner_plans (user_id, plan_year, data) values ('b2222222-0000-0000-0000-0000000000b2', 2027, '{}');

select set_config('request.jwt.claim.sub', 'b2222222-0000-0000-0000-0000000000b2', false);
\echo '--- Vikram sees and changes nothing of hers: expect 0, UPDATE 0, DELETE 0'
select count(*) as vikram_sees from public.planner_plans;
update public.planner_plans set data = '{}';
delete from public.planner_plans;
select set_config('request.jwt.claim.sub', 'e5555555-0000-0000-0000-0000000000e5', false);
\echo '--- someone who is not a member cannot save: expect 1 error'
select public.save_plan(2027, '{}', null);
reset role;
