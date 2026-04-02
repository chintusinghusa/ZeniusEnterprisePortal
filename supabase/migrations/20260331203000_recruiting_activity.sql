alter table public.job_notes
  add column if not exists author_name text;

create table if not exists public.candidate_notes (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  author_profile_id uuid references public.employee_profiles(id),
  author_name text,
  note text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.recruiting_activity_events (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  application_id uuid references public.candidate_applications(id) on delete cascade,
  requisition_id uuid references public.job_requisitions(id) on delete cascade,
  actor_profile_id uuid references public.employee_profiles(id),
  actor_name text,
  event_type text not null,
  headline text not null,
  detail text not null,
  stage_label text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists candidate_notes_candidate_id_idx
  on public.candidate_notes(candidate_id, created_at desc);

create index if not exists recruiting_activity_events_candidate_id_idx
  on public.recruiting_activity_events(candidate_id, created_at desc);

alter table public.candidate_notes enable row level security;
alter table public.recruiting_activity_events enable row level security;

drop policy if exists "recruiting_roles_read_candidate_notes" on public.candidate_notes;
create policy "recruiting_roles_read_candidate_notes"
on public.candidate_notes
for select
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_write_candidate_notes" on public.candidate_notes;
create policy "recruiting_roles_write_candidate_notes"
on public.candidate_notes
for all
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
)
with check (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_read_activity_events" on public.recruiting_activity_events;
create policy "recruiting_roles_read_activity_events"
on public.recruiting_activity_events
for select
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_write_activity_events" on public.recruiting_activity_events;
create policy "recruiting_roles_write_activity_events"
on public.recruiting_activity_events
for all
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
)
with check (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);
