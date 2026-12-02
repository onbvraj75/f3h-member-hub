-- F3H Member Hub: core schema
-- Members sign in by email OTP. Only emails in public.members can create an account.
-- Attendance is marked with a live session code inside a time window, validated server-side.

-- ============ ENUMS ============
create type public.app_role as enum ('admin', 'member');
create type public.session_type as enum ('saturday', 'monday', 'special');
create type public.attendance_method as enum ('code', 'admin');
create type public.app_category as enum ('AI Tool', 'Calculator', 'Course', 'Download', 'Community');
create type public.app_open_mode as enum ('embed', 'new_tab');
create type public.app_status as enum ('live', 'coming_soon');

-- ============ MEMBERS (allowlist) ============
create table public.members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null unique,
  phone text,
  is_active boolean not null default true,
  on_leaderboard boolean not null default true,  -- false for hosts/admins who shouldn't compete
  joined_at timestamptz not null default now(),
  user_id uuid unique references auth.users(id) on delete set null,
  constraint members_email_lower check (email = lower(email))
);
create index members_user_id_idx on public.members (user_id);

create or replace function public.normalize_member_email()
returns trigger language plpgsql set search_path = public as $$
begin
  new.email := lower(trim(new.email));
  new.full_name := trim(new.full_name);
  return new;
end $$;
create trigger members_normalize_email before insert or update on public.members
for each row execute function public.normalize_member_email();

-- ============ ROLES ============
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
create index user_roles_user_id_idx on public.user_roles (user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(auth.uid(), 'admin')
$$;

create or replace function public.current_member_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.members where user_id = auth.uid() and is_active limit 1
$$;

create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_member_id() is not null or public.is_admin()
$$;

-- Sign-in pre-check: answers only true/false for one email.
create or replace function public.is_registered_email(p_email text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where email = lower(trim(p_email)) and is_active)
$$;

-- Server-side allowlist: no auth account can be created for an email not on the member list.
create or replace function public.enforce_member_allowlist()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.members where email = lower(new.email) and is_active) then
    raise exception 'This email isn''t registered with F3H.';
  end if;
  return new;
end $$;
create trigger f3h_enforce_member_allowlist before insert on auth.users
for each row execute function public.enforce_member_allowlist();

create or replace function public.link_member_on_signup()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.members set user_id = new.id where email = lower(new.email) and user_id is null;
  insert into public.user_roles (user_id, role) values (new.id, 'member') on conflict do nothing;
  return new;
end $$;
create trigger f3h_link_member_on_signup after insert on auth.users
for each row execute function public.link_member_on_signup();

-- Re-link on every login (covers members whose record was re-created by an admin).
create or replace function public.claim_membership()
returns uuid language plpgsql security definer set search_path = public as $$
declare v_email text; v_id uuid;
begin
  select lower(email) into v_email from auth.users where id = auth.uid();
  if v_email is null then return null; end if;
  update public.members set user_id = auth.uid()
   where email = v_email and is_active and (user_id is null or user_id = auth.uid())
   returning id into v_id;
  return v_id;
end $$;

-- ============ SESSIONS (meetings) ============
create or replace function public.gen_checkin_code()
returns text language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, 6)
$$;

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  session_type public.session_type not null default 'special',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  points integer,
  checkin_code text not null default public.gen_checkin_code(),
  checkin_opens_at timestamptz,
  checkin_closes_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  constraint sessions_time_order check (ends_at > starts_at)
);
create index sessions_starts_at_idx on public.sessions (starts_at);
create index sessions_code_idx on public.sessions (checkin_code);

create or replace function public.session_defaults()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.points is null then
    new.points := case new.session_type when 'saturday' then 250 when 'monday' then 150 else 100 end;
  end if;
  if new.checkin_opens_at is null then new.checkin_opens_at := new.starts_at - interval '10 minutes'; end if;
  if new.checkin_closes_at is null then new.checkin_closes_at := new.starts_at + interval '30 minutes'; end if;
  new.checkin_code := upper(new.checkin_code);
  return new;
end $$;
create trigger sessions_defaults before insert or update on public.sessions
for each row execute function public.session_defaults();

-- ============ ATTENDANCE ============
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  method public.attendance_method not null default 'code',
  points_awarded integer not null default 0,
  unique (session_id, member_id)
);
create index attendance_session_idx on public.attendance (session_id);
create index attendance_member_idx on public.attendance (member_id);

-- ============ APPS REGISTRY ============
create table public.apps (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  category public.app_category not null default 'AI Tool',
  icon text not null default 'AppWindow',
  url text not null default '',
  open_mode public.app_open_mode not null default 'new_tab',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  status public.app_status not null default 'coming_soon',
  created_at timestamptz not null default now()
);
create index apps_sort_idx on public.apps (sort_order);

-- ============ PRIVILEGES ============
-- Supabase grants everything on public tables by default; tighten that first.
revoke all on public.members, public.user_roles, public.sessions, public.attendance, public.apps from anon, authenticated;

grant select, insert, update, delete on public.members to authenticated;
grant select on public.user_roles to authenticated;
-- checkin_code is deliberately absent: nobody can read it through the API.
grant select (id, title, session_type, starts_at, ends_at, points, checkin_opens_at, checkin_closes_at, created_by, created_at)
  on public.sessions to authenticated;
grant insert, delete on public.sessions to authenticated;
grant update (title, session_type, starts_at, ends_at, points, checkin_opens_at, checkin_closes_at) on public.sessions to authenticated;
grant select, insert, update, delete on public.attendance to authenticated;
grant select, insert, update, delete on public.apps to authenticated;

alter table public.members enable row level security;
alter table public.user_roles enable row level security;
alter table public.sessions enable row level security;
alter table public.attendance enable row level security;
alter table public.apps enable row level security;

create policy "Read own roles" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "Read own member row" on public.members for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "Admins insert members" on public.members for insert to authenticated with check (public.is_admin());
create policy "Admins update members" on public.members for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins delete members" on public.members for delete to authenticated using (public.is_admin());

create policy "Members read sessions" on public.sessions for select to authenticated using (public.is_member());
create policy "Admins insert sessions" on public.sessions for insert to authenticated with check (public.is_admin());
create policy "Admins update sessions" on public.sessions for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins delete sessions" on public.sessions for delete to authenticated using (public.is_admin());

create policy "Read own attendance" on public.attendance for select to authenticated
  using (member_id = public.current_member_id() or public.is_admin());
create policy "Admins insert attendance" on public.attendance for insert to authenticated with check (public.is_admin());
create policy "Admins update attendance" on public.attendance for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins delete attendance" on public.attendance for delete to authenticated using (public.is_admin());

create policy "Members read active apps" on public.apps for select to authenticated
  using ((is_active and public.is_member()) or public.is_admin());
create policy "Admins insert apps" on public.apps for insert to authenticated with check (public.is_admin());
create policy "Admins update apps" on public.apps for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins delete apps" on public.apps for delete to authenticated using (public.is_admin());

-- ============ RPCs ============
-- Member check-in. Every rule is enforced here, never in the browser.
create or replace function public.check_in(session_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_member uuid; v_code text; s record; v_any record;
begin
  v_member := public.current_member_id();
  if v_member is null then raise exception 'Only active F3H members can check in.'; end if;
  v_code := upper(regexp_replace(coalesce(session_code, ''), '\s', '', 'g'));
  if length(v_code) <> 6 then raise exception 'Enter the 6-character code shown in the meeting.'; end if;

  select * into s from public.sessions
   where checkin_code = v_code and now() between checkin_opens_at and checkin_closes_at
   order by starts_at desc limit 1;

  if s.id is null then
    select * into v_any from public.sessions where checkin_code = v_code order by starts_at desc limit 1;
    if v_any.id is not null and now() < v_any.checkin_opens_at then
      raise exception 'Check-in for this meeting has not opened yet.';
    elsif v_any.id is not null then
      raise exception 'Check-in for this meeting is closed.';
    end if;
    raise exception 'That code is not valid. Check the code shown by the host.';
  end if;

  if exists (select 1 from public.attendance where session_id = s.id and member_id = v_member) then
    raise exception 'You are already marked present for this meeting.';
  end if;

  insert into public.attendance (session_id, member_id, method, points_awarded)
  values (s.id, v_member, 'code', s.points);

  return jsonb_build_object('session_id', s.id, 'title', s.title, 'points', s.points,
    'early', now() < s.starts_at);
end $$;

-- Admin: reveal / rotate a session's code.
create or replace function public.admin_session_code(p_session_id uuid)
returns text language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return (select checkin_code from public.sessions where id = p_session_id);
end $$;

create or replace function public.regenerate_session_code(p_session_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  v := public.gen_checkin_code();
  update public.sessions set checkin_code = v where id = p_session_id;
  return v;
end $$;

-- Admin: mark a member present by hand (awards the session's points).
create or replace function public.admin_mark_attendance(p_session_id uuid, p_member_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  insert into public.attendance (session_id, member_id, method, points_awarded, checked_in_at)
  select s.id, p_member_id, 'admin', s.points, greatest(least(now(), s.ends_at), s.starts_at)
  from public.sessions s where s.id = p_session_id
  on conflict (session_id, member_id) do nothing;
end $$;

-- Admin: who checked in for a session.
create or replace function public.session_checkins(p_session_id uuid)
returns table (attendance_id uuid, member_id uuid, full_name text, email text, checked_in_at timestamptz, method public.attendance_method, points_awarded integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query select a.id, m.id, m.full_name, m.email, a.checked_in_at, a.method, a.points_awarded
    from public.attendance a join public.members m on m.id = a.member_id
    where a.session_id = p_session_id order by a.checked_in_at;
end $$;

create or replace function public.session_checkin_count(p_session_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select case when public.is_member()
    then (select count(*)::int from public.attendance where session_id = p_session_id) else 0 end
$$;

-- Leaderboard for any period (p_from inclusive, p_to exclusive; nulls mean open-ended).
-- Exposes names and totals only, never emails or phones.
create or replace function public.leaderboard(p_from timestamptz default null, p_to timestamptz default null)
returns table (member_id uuid, full_name text, sessions_attended integer, points integer, first_checkin timestamptz, rank integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_member() then return; end if;
  return query
  with agg as (
    select m.id, m.full_name,
      count(a.id)::int as n,
      coalesce(sum(a.points_awarded), 0)::int as pts,
      min(a.checked_in_at) as first_in
    from public.members m
    left join public.attendance a on a.member_id = m.id
      and exists (select 1 from public.sessions s where s.id = a.session_id
        and (p_from is null or s.starts_at >= p_from) and (p_to is null or s.starts_at < p_to))
    where m.is_active and m.on_leaderboard
    group by m.id, m.full_name
  )
  select agg.id, agg.full_name, agg.n, agg.pts, agg.first_in,
    (row_number() over (order by agg.pts desc, agg.first_in asc nulls last, agg.full_name))::int
  from agg
  order by 6;
end $$;

-- Per-member stats: attendance rate, streaks and badges.
create or replace function public.member_stats()
returns table (member_id uuid, total_sessions integer, attended integer, current_streak integer, best_streak integer, perfect_weeks integer, early_bird boolean, total_points integer)
language plpgsql stable security definer set search_path = public as $$
declare m record; s record; v_cur int; v_best int; v_run int; v_total int; v_att int; v_broken boolean;
begin
  if not public.is_member() then return; end if;
  for m in select id, joined_at from public.members where is_active loop
    v_total := 0; v_att := 0; v_run := 0; v_best := 0; v_cur := 0; v_broken := false;
    for s in
      select se.id, se.checkin_closes_at,
        exists (select 1 from public.attendance a where a.session_id = se.id and a.member_id = m.id) as att
      from public.sessions se
      where se.starts_at <= now()
        and (se.ends_at >= date_trunc('day', m.joined_at)
          or exists (select 1 from public.attendance a2 where a2.session_id = se.id and a2.member_id = m.id))
      order by se.starts_at asc
    loop
      if s.att then v_att := v_att + 1; v_total := v_total + 1; v_run := v_run + 1; v_best := greatest(v_best, v_run);
      elsif s.checkin_closes_at < now() then v_total := v_total + 1; v_run := 0;
      end if;
    end loop;
    for s in
      select se.id, se.checkin_closes_at,
        exists (select 1 from public.attendance a where a.session_id = se.id and a.member_id = m.id) as att
      from public.sessions se
      where se.starts_at <= now()
        and (se.ends_at >= date_trunc('day', m.joined_at)
          or exists (select 1 from public.attendance a2 where a2.session_id = se.id and a2.member_id = m.id))
      order by se.starts_at desc
    loop
      exit when v_broken;
      if s.att then v_cur := v_cur + 1;
      elsif s.checkin_closes_at < now() then v_broken := true;
      end if;
    end loop;

    member_id := m.id; total_sessions := v_total; attended := v_att;
    current_streak := v_cur; best_streak := v_best;
    select count(*)::int into perfect_weeks from (
      select date_trunc('week', se.starts_at at time zone 'Asia/Kolkata') wk,
        count(*) as n, count(a.id) as got
      from public.sessions se
      left join public.attendance a on a.session_id = se.id and a.member_id = m.id
      where se.session_type in ('saturday', 'monday') and se.checkin_closes_at < now()
        and (se.ends_at >= date_trunc('day', m.joined_at) or a.id is not null)
      group by 1
    ) w where w.n >= 2 and w.got = w.n;
    select exists (select 1 from public.attendance a join public.sessions se on se.id = a.session_id
      where a.member_id = m.id and a.checked_in_at < se.starts_at) into early_bird;
    select coalesce(sum(points_awarded), 0)::int into total_points from public.attendance a where a.member_id = m.id;
    return next;
  end loop;
end $$;

-- Members set their own display name (the member list may only have emails).
create or replace function public.update_my_name(p_name text)
returns void language plpgsql security definer set search_path = public as $$
declare v text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if public.current_member_id() is null then raise exception 'Only active members can change their name.'; end if;
  if length(v) < 2 or length(v) > 60 then raise exception 'Name must be 2 to 60 characters.'; end if;
  update public.members set full_name = v where id = public.current_member_id();
end $$;

-- Function privileges
revoke all on function public.check_in(text), public.admin_session_code(uuid), public.regenerate_session_code(uuid),
  public.admin_mark_attendance(uuid, uuid), public.session_checkins(uuid), public.session_checkin_count(uuid),
  public.leaderboard(timestamptz, timestamptz), public.member_stats(), public.claim_membership(),
  public.update_my_name(text)
  from public, anon;
grant execute on function public.check_in(text), public.admin_session_code(uuid), public.regenerate_session_code(uuid),
  public.admin_mark_attendance(uuid, uuid), public.session_checkins(uuid), public.session_checkin_count(uuid),
  public.leaderboard(timestamptz, timestamptz), public.member_stats(), public.claim_membership(),
  public.update_my_name(text)
  to authenticated;
grant execute on function public.is_registered_email(text) to anon, authenticated;

-- ============ SEED: app registry ============
insert into public.apps (name, description, category, icon, url, open_mode, sort_order, status) values
  ('Course Feedback Hub', 'Share feedback on F3H courses and sessions.', 'Community', 'MessageSquareHeart', '', 'new_tab', 1, 'coming_soon'),
  ('Insight Genie', 'AI investment reports from company documents.', 'AI Tool', 'Sparkles', '', 'new_tab', 2, 'coming_soon'),
  ('Six Engine Insights', 'One-page equity research on the Six Engine framework.', 'AI Tool', 'Cpu', '', 'new_tab', 3, 'coming_soon'),
  ('Stock Insight Pro', 'Rank stocks by CAF score and size your allocation.', 'Calculator', 'LineChart', '', 'new_tab', 4, 'coming_soon'),
  ('Portfolio Wizard', 'Build, track and report on your stock portfolio.', 'Calculator', 'PieChart', '', 'new_tab', 5, 'coming_soon');
