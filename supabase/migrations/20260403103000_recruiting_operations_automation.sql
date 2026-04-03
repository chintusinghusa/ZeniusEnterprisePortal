create table if not exists public.recruiting_import_batches (
  id uuid primary key default gen_random_uuid(),
  entity text not null,
  status text not null default 'queued',
  row_count integer not null default 0,
  imported_count integer not null default 0,
  failed_count integer not null default 0,
  errors text[] not null default '{}'::text[],
  actor_email text,
  sync_run_id uuid references public.sync_runs(id) on delete set null,
  payload_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  completed_at timestamptz
);

create index if not exists recruiting_import_batches_created_at_idx
  on public.recruiting_import_batches (created_at desc);

create index if not exists recruiting_import_batches_status_idx
  on public.recruiting_import_batches (status, entity, created_at desc);

alter table public.recruiting_import_batches enable row level security;

drop policy if exists "recruiting_roles_read_import_batches" on public.recruiting_import_batches;
create policy "recruiting_roles_read_import_batches"
on public.recruiting_import_batches
for select
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
  or public.has_role('platform_admin')
);

drop policy if exists "recruiting_roles_write_import_batches" on public.recruiting_import_batches;
create policy "recruiting_roles_write_import_batches"
on public.recruiting_import_batches
for all
using (
  public.has_role('recruiting_manager')
  or public.has_role('platform_admin')
)
with check (
  public.has_role('recruiting_manager')
  or public.has_role('platform_admin')
);
