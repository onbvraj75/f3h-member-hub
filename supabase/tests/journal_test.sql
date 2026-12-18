-- Behaviour tests for the trading journal privacy rules. Run after stub_supabase.sql and the migrations.
\set ON_ERROR_STOP 0
insert into public.members (full_name, email) values ('Asha Rao', 'asha.j@example.com'), ('Vikram N', 'vikram.j@example.com'), ('Admin J', 'admin.j@example.com');
insert into auth.users (id, email) values ('a1111111-1111-1111-1111-111111111111', 'asha.j@example.com'),
  ('b2222222-2222-2222-2222-222222222222', 'vikram.j@example.com'),
  ('c3333333-3333-3333-3333-333333333333', 'admin.j@example.com'),
  ('d4444444-4444-4444-4444-444444444444', 'asha.j@example.com');
update public.members set user_id = 'a1111111-1111-1111-1111-111111111111' where email = 'asha.j@example.com';
update public.members set user_id = 'b2222222-2222-2222-2222-222222222222' where email = 'vikram.j@example.com';
update public.members set user_id = 'c3333333-3333-3333-3333-333333333333' where email = 'admin.j@example.com';
insert into public.user_roles (user_id, role) values ('c3333333-3333-3333-3333-333333333333', 'admin');

set role authenticated;
select set_config('request.jwt.claim.sub', 'a1111111-1111-1111-1111-111111111111', false);
\echo '--- Asha creates a portfolio and entries'
insert into public.journal_portfolios (id, name) values ('aaaa0000-0000-0000-0000-000000000001', 'Zerodha');
insert into public.journal_entries (portfolio_id, symbol, entry_type, trade_date, qty, price)
  values ('aaaa0000-0000-0000-0000-000000000001', 'RELIANCE', 'BUY', '2025-01-10', 10, 1200);
insert into public.journal_entries (portfolio_id, symbol, entry_type, trade_date, ratio_new, ratio_old)
  values ('aaaa0000-0000-0000-0000-000000000001', 'RELIANCE', 'BONUS', '2025-02-10', 1, 1);
\echo '--- bad shapes are rejected (expect 3 errors)'
insert into public.journal_entries (portfolio_id, symbol, entry_type, trade_date, qty, price)
  values ('aaaa0000-0000-0000-0000-000000000001', 'RELIANCE', 'BUY', '2025-01-10', 0, 1200);
insert into public.journal_entries (portfolio_id, symbol, entry_type, trade_date, qty, price, ratio_new, ratio_old)
  values ('aaaa0000-0000-0000-0000-000000000001', 'RELIANCE', 'SPLIT', '2025-01-10', 5, null, 5, 1);
insert into public.journal_entries (portfolio_id, symbol, entry_type, trade_date, qty, price)
  values ('aaaa0000-0000-0000-0000-000000000001', 'reliance', 'BUY', '2025-01-10', 1, 1);
insert into public.journal_returns (opted_in, return_pct) values (true, 12.5);
select count(*) as asha_entries from public.journal_entries;

select set_config('request.jwt.claim.sub', 'b2222222-2222-2222-2222-222222222222', false);
\echo '--- Vikram sees none of Asha''s rows (expect 0, 0)'
select count(*) as vikram_sees_portfolios from public.journal_portfolios;
select count(*) as vikram_sees_entries from public.journal_entries;
\echo '--- Vikram cannot add to Asha''s portfolio, or write as Asha (expect 2 errors)'
insert into public.journal_entries (portfolio_id, symbol, entry_type, trade_date, qty, price)
  values ('aaaa0000-0000-0000-0000-000000000001', 'TCS', 'BUY', '2025-01-10', 1, 1);
insert into public.journal_portfolios (user_id, name) values ('a1111111-1111-1111-1111-111111111111', 'Sneaky');
\echo '--- Vikram cannot change or delete Asha''s rows (expect UPDATE 0, DELETE 0)'
update public.journal_entries set qty = 999;
delete from public.journal_entries;
\echo '--- Vikram cannot run admin stats (expect error)'
select * from public.journal_group_stats();
\echo '--- Returns board shows only opted-in name and % (expect Asha Rao 12.50)'
select full_name, return_pct from public.journal_returns_board();

select set_config('request.jwt.claim.sub', 'c3333333-3333-3333-3333-333333333333', false);
\echo '--- Admin cannot read journals directly (expect 0)'
select count(*) as admin_sees_entries from public.journal_entries;
\echo '--- Admin gets anonymous totals only'
select exchange, symbol, members, entries from public.journal_group_stats();
select * from public.journal_group_totals();

select set_config('request.jwt.claim.sub', 'd4444444-4444-4444-4444-444444444444', false);
\echo '--- Signed-in user without member record cannot write (expect error)'
insert into public.journal_portfolios (name) values ('Ghost');

select set_config('request.jwt.claim.sub', 'a1111111-1111-1111-1111-111111111111', false);
\echo '--- Deleting a portfolio removes its entries (expect 0)'
delete from public.journal_portfolios where id = 'aaaa0000-0000-0000-0000-000000000001';
select count(*) as asha_entries_after from public.journal_entries;
reset role;
