-- Trading journal (Phase 1): each member logs BUY / SELL / BONUS / SPLIT / OPENING entries for NSE and BSE stocks.
-- Holdings, FIFO profit and summaries are calculated in the app from these entries.
-- Privacy: every row belongs to one signed-in user and only that user can read or change it.
-- Admins get anonymous group totals only, through journal_group_stats().

create table if not exists public.journal_portfolios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (user_id, name),
  unique (id, user_id) -- lets entries prove their portfolio has the same owner
);
create index if not exists journal_portfolios_user_idx on public.journal_portfolios (user_id);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  portfolio_id uuid not null,
  exchange text not null default 'NSE' check (exchange in ('NSE', 'BSE')),
  symbol text not null check (symbol ~ '^[A-Z0-9][A-Z0-9&-]{0,19}$'),
  entry_type text not null check (entry_type in ('BUY', 'SELL', 'BONUS', 'SPLIT', 'OPENING')),
  trade_date date not null check (trade_date >= date '1990-01-01'),
  qty numeric(18, 4),            -- BUY, SELL, OPENING
  price numeric(18, 4),          -- BUY, SELL; OPENING = average cost per share
  ratio_new int,                 -- BONUS: new shares for every ratio_old held. SPLIT: shares after
  ratio_old int,                 -- BONUS: shares held. SPLIT: shares before
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  foreign key (portfolio_id, user_id) references public.journal_portfolios (id, user_id) on delete cascade,
  constraint journal_entry_shape check (
    case
      when entry_type in ('BUY', 'SELL') then qty > 0 and price > 0 and ratio_new is null and ratio_old is null
      when entry_type = 'OPENING' then qty > 0 and price > 0 and ratio_new is null and ratio_old is null
      when entry_type in ('BONUS', 'SPLIT') then qty is null and price is null
        and ratio_new > 0 and ratio_old > 0 and ratio_new <= 1000 and ratio_old <= 1000
      else false
    end
  )
);
create index if not exists journal_entries_user_idx on public.journal_entries (user_id, portfolio_id);
create index if not exists journal_entries_symbol_idx on public.journal_entries (symbol);

revoke all on public.journal_portfolios, public.journal_entries from anon, authenticated;
grant select, insert, update, delete on public.journal_portfolios, public.journal_entries to authenticated;
alter table public.journal_portfolios enable row level security;
alter table public.journal_entries enable row level security;

drop policy if exists "Owner reads portfolios" on public.journal_portfolios;
drop policy if exists "Owner writes portfolios" on public.journal_portfolios;
drop policy if exists "Owner reads entries" on public.journal_entries;
drop policy if exists "Owner writes entries" on public.journal_entries;
-- Owner only. Admins are deliberately not given access here.
create policy "Owner reads portfolios" on public.journal_portfolios for select to authenticated
  using (user_id = auth.uid());
create policy "Owner writes portfolios" on public.journal_portfolios for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_member());
create policy "Owner reads entries" on public.journal_entries for select to authenticated
  using (user_id = auth.uid());
create policy "Owner writes entries" on public.journal_entries for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_member());

-- Anonymous group totals for admins: how many members log each stock. No names, quantities or prices.
create or replace function public.journal_group_stats()
returns table (exchange text, symbol text, members bigint, entries bigint, last_entry date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  return query
    select e.exchange, e.symbol, count(distinct e.user_id), count(*), max(e.trade_date)
    from public.journal_entries e
    group by e.exchange, e.symbol
    order by 3 desc, 4 desc, 2
    limit 50;
end $$;

create or replace function public.journal_group_totals()
returns table (members bigint, portfolios bigint, entries bigint, stocks bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  return query
    select (select count(distinct user_id) from public.journal_entries),
           (select count(*) from public.journal_portfolios),
           (select count(*) from public.journal_entries),
           (select count(distinct (exchange, symbol)) from public.journal_entries);
end $$;

revoke all on function public.journal_group_stats(), public.journal_group_totals() from public, anon;
grant execute on function public.journal_group_stats(), public.journal_group_totals() to authenticated;

-- Opt-in returns board: a member may share ONLY their overall % return with other members.
-- The app refreshes the % each time the member opens their journal (prices come from the app, not the database).
create table if not exists public.journal_returns (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  opted_in boolean not null default false,
  return_pct numeric(9, 2),
  updated_at timestamptz not null default now()
);
revoke all on public.journal_returns from anon, authenticated;
grant select, insert, update, delete on public.journal_returns to authenticated;
alter table public.journal_returns enable row level security;
drop policy if exists "Owner manages own return" on public.journal_returns;
create policy "Owner manages own return" on public.journal_returns for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_member());

-- What every member sees: display name and % return of members who opted in. Nothing else.
create or replace function public.journal_returns_board()
returns table (member_id uuid, full_name text, return_pct numeric, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.full_name, r.return_pct, r.updated_at
  from public.journal_returns r
  join public.members m on m.user_id = r.user_id and m.is_active
  where r.opted_in and r.return_pct is not null and public.is_member()
  order by r.return_pct desc, m.full_name
$$;
revoke all on function public.journal_returns_board() from public, anon;
grant execute on function public.journal_returns_board() to authenticated;
