-- "Others" sector: up to 5 NSE stocks picked by an admin, shown as an extra sector on the Sectors screen.
create table if not exists public.custom_sector (
  id int primary key default 1 check (id = 1), -- a single row
  name text not null default 'Others',
  symbols text[] not null default '{}'
    check (cardinality(symbols) <= 5),
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);

revoke all on public.custom_sector from anon, authenticated;
grant select, insert, update on public.custom_sector to authenticated;
alter table public.custom_sector enable row level security;

drop policy if exists "Members read custom sector" on public.custom_sector;
drop policy if exists "Admins insert custom sector" on public.custom_sector;
drop policy if exists "Admins update custom sector" on public.custom_sector;
create policy "Members read custom sector" on public.custom_sector for select to authenticated using (public.is_member());
create policy "Admins insert custom sector" on public.custom_sector for insert to authenticated with check (public.is_admin());
create policy "Admins update custom sector" on public.custom_sector for update to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.custom_sector (id) values (1) on conflict (id) do nothing;
