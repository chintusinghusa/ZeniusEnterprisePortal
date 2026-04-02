alter table public.sync_runs
  add column if not exists trigger_source text,
  add column if not exists retry_count integer not null default 0,
  add column if not exists failure_reason text,
  add column if not exists next_retry_at timestamptz,
  add column if not exists actor_email text;

create table if not exists public.platform_notifications (
  id uuid primary key default gen_random_uuid(),
  severity text not null,
  title text not null,
  message text not null,
  source_type text not null,
  source_key text not null,
  acknowledged_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  unique (source_type, source_key, title)
);

create index if not exists platform_notifications_created_at_idx
  on public.platform_notifications(created_at desc);

alter table public.platform_notifications enable row level security;

drop policy if exists "platform_notifications_admin_read" on public.platform_notifications;
create policy "platform_notifications_admin_read"
on public.platform_notifications
for select
using (public.has_role('platform_admin'));

drop policy if exists "platform_notifications_admin_write" on public.platform_notifications;
create policy "platform_notifications_admin_write"
on public.platform_notifications
for all
using (public.has_role('platform_admin'))
with check (public.has_role('platform_admin'));
