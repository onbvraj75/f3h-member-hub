-- Sign-ups from the public webinar landing page (/class).
-- Written only by the server (/api/register) with the service-role key, so the public can never
-- read or change them. Admins can read them from the hub.
-- Re-runnable.

create table if not exists public.webinar_registrations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- Same id as the Meta pixel CompleteRegistration event, so a retry never saves twice.
  event_id text not null unique,
  name text not null check (char_length(name) between 2 and 80),
  email text not null check (char_length(email) <= 254),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  consent boolean not null default false,
  class_starts_at timestamptz not null,
  variant text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  page_url text,
  graphy_status text not null default 'pending'
    check (graphy_status in ('pending', 'enrolled', 'already_enrolled', 'failed', 'skipped_no_keys')),
  graphy_error text,
  graphy_enrolled_at timestamptz
);

create index if not exists webinar_registrations_created_at_idx on public.webinar_registrations (created_at desc);
create index if not exists webinar_registrations_class_idx on public.webinar_registrations (class_starts_at);

alter table public.webinar_registrations enable row level security;
revoke all on public.webinar_registrations from anon, authenticated;
grant select on public.webinar_registrations to authenticated;
grant all on public.webinar_registrations to service_role;

drop policy if exists "Admins can read webinar registrations" on public.webinar_registrations;
create policy "Admins can read webinar registrations" on public.webinar_registrations
  for select to authenticated using (public.is_admin());
