do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'integration_connections_provider_key_key'
  ) then
    alter table public.integration_connections
      add constraint integration_connections_provider_key_key unique (provider_key);
  end if;
end $$;

create table if not exists public.feature_runtime_state (
  id uuid primary key default gen_random_uuid(),
  feature_id text not null unique,
  rollout_state text not null default 'enabled',
  provisioning_override text,
  notes text,
  updated_by uuid references public.employee_profiles(id),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.platform_health_checks (
  id uuid primary key default gen_random_uuid(),
  subject_type text not null,
  subject_key text not null,
  status text not null,
  summary text not null,
  details_json jsonb not null default '{}'::jsonb,
  checked_at timestamptz not null default timezone('utc', now()),
  unique (subject_type, subject_key)
);

alter table public.feature_runtime_state enable row level security;
alter table public.platform_health_checks enable row level security;

drop policy if exists "feature_runtime_state_admin_read" on public.feature_runtime_state;
create policy "feature_runtime_state_admin_read"
on public.feature_runtime_state
for select
using (public.has_role('platform_admin'));

drop policy if exists "feature_runtime_state_admin_write" on public.feature_runtime_state;
create policy "feature_runtime_state_admin_write"
on public.feature_runtime_state
for all
using (public.has_role('platform_admin'))
with check (public.has_role('platform_admin'));

drop policy if exists "platform_health_checks_admin_read" on public.platform_health_checks;
create policy "platform_health_checks_admin_read"
on public.platform_health_checks
for select
using (public.has_role('platform_admin'));

drop policy if exists "platform_health_checks_admin_write" on public.platform_health_checks;
create policy "platform_health_checks_admin_write"
on public.platform_health_checks
for all
using (public.has_role('platform_admin'))
with check (public.has_role('platform_admin'));
