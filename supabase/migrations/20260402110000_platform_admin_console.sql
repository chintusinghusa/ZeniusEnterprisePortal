create table if not exists public.platform_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  value_json jsonb not null default 'null'::jsonb,
  scope text not null default 'global',
  description text,
  updated_by uuid references public.employee_profiles(id),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (key, scope)
);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_profile_id uuid references public.employee_profiles(id),
  actor_email text,
  action_type text not null,
  target_type text not null,
  target_key text not null,
  summary text not null,
  details_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists platform_settings_scope_idx
  on public.platform_settings(scope, key);

create index if not exists admin_audit_logs_created_at_idx
  on public.admin_audit_logs(created_at desc);

alter table public.platform_settings enable row level security;
alter table public.admin_audit_logs enable row level security;

drop policy if exists "platform_settings_admin_read" on public.platform_settings;
create policy "platform_settings_admin_read"
on public.platform_settings
for select
using (public.has_role('platform_admin'));

drop policy if exists "platform_settings_admin_write" on public.platform_settings;
create policy "platform_settings_admin_write"
on public.platform_settings
for all
using (public.has_role('platform_admin'))
with check (public.has_role('platform_admin'));

drop policy if exists "admin_audit_logs_admin_read" on public.admin_audit_logs;
create policy "admin_audit_logs_admin_read"
on public.admin_audit_logs
for select
using (public.has_role('platform_admin'));

drop policy if exists "admin_audit_logs_admin_write" on public.admin_audit_logs;
create policy "admin_audit_logs_admin_write"
on public.admin_audit_logs
for all
using (public.has_role('platform_admin'))
with check (public.has_role('platform_admin'));
