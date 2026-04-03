alter table public.job_board_postings
  add column if not exists provider_status text,
  add column if not exists raw_provider_status text,
  add column if not exists last_synced_at timestamptz,
  add column if not exists last_ingested_at timestamptz,
  add column if not exists sync_cursor text,
  add column if not exists warning_flags text[] not null default '{}'::text[],
  add column if not exists latest_sync_run_id uuid references public.sync_runs(id),
  add column if not exists last_error text;

alter table public.candidates
  add column if not exists source_provider_key text,
  add column if not exists source_metadata jsonb not null default '{}'::jsonb;

alter table public.candidate_applications
  add column if not exists source_provider_key text,
  add column if not exists ingestion_metadata jsonb not null default '{}'::jsonb;

alter table public.job_board_activity_events
  add column if not exists external_activity_id text,
  add column if not exists dedupe_key text,
  add column if not exists sync_run_id uuid references public.sync_runs(id);

create index if not exists job_board_postings_provider_status_idx
  on public.job_board_postings (provider_key, provider_status, last_synced_at desc);

create unique index if not exists job_board_activity_events_provider_dedupe_idx
  on public.job_board_activity_events (provider_key, dedupe_key);

create index if not exists job_board_activity_events_sync_run_idx
  on public.job_board_activity_events (sync_run_id, occurred_at desc);

alter table public.job_board_activity_events enable row level security;

drop policy if exists "recruiting_roles_read_board_activity_events" on public.job_board_activity_events;
create policy "recruiting_roles_read_board_activity_events"
on public.job_board_activity_events
for select
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_write_board_activity_events" on public.job_board_activity_events;
create policy "recruiting_roles_write_board_activity_events"
on public.job_board_activity_events
for all
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
)
with check (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);
