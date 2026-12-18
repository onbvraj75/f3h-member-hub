-- Behaviour tests for the admin "Others" sector. Run after stub_supabase.sql and both migrations.
\set ON_ERROR_STOP 0
insert into public.members (full_name, email) values ('Asha Rao', 'asha@example.com'), ('Admin User', 'admin@example.com');
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'asha@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'admin@example.com');
insert into public.user_roles (user_id, role) values ('33333333-3333-3333-3333-333333333333', 'admin');
select public.claim_membership();

set role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
\echo '--- admin saves 5 stocks (expect UPDATE 1 via upsert)'
insert into public.custom_sector (id, symbols) values (1, array['RELIANCE','TCS','M&M','ITC','DLF'])
  on conflict (id) do update set symbols = excluded.symbols;
\echo '--- admin cannot save 6 (expect check violation)'
update public.custom_sector set symbols = array['A','B','C','D','E','F'] where id = 1;

select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select public.claim_membership();
\echo '--- member reads the picks'
select symbols from public.custom_sector;
\echo '--- member cannot change them (expect UPDATE 0) or insert (expect RLS error)'
update public.custom_sector set symbols = '{}' where id = 1;
insert into public.custom_sector (id, symbols) values (1, '{}') on conflict (id) do update set symbols = excluded.symbols;
reset role;
select symbols from public.custom_sector;
