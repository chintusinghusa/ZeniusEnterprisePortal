alter table public.job_requisitions
  add column if not exists department text;

alter table public.candidates
  add column if not exists resume_file_name text,
  add column if not exists candidate_status text not null default 'Active',
  add column if not exists owner_name text;

alter table public.candidate_applications
  add column if not exists interviewer_owner text,
  add column if not exists last_stage_change_at timestamptz;

alter table public.candidate_submissions
  add column if not exists status text not null default 'Sent',
  add column if not exists submission_payload jsonb not null default '{}'::jsonb;

create table if not exists public.recruiting_interview_feedback (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.candidate_applications(id) on delete cascade,
  interviewer_name text not null,
  recommendation text not null,
  notes text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists recruiting_interview_feedback_application_id_idx
  on public.recruiting_interview_feedback(application_id, created_at desc);

alter table public.recruiting_interview_feedback enable row level security;

drop policy if exists "recruiting_roles_read_interview_feedback" on public.recruiting_interview_feedback;
create policy "recruiting_roles_read_interview_feedback"
on public.recruiting_interview_feedback
for select
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_write_interview_feedback" on public.recruiting_interview_feedback;
create policy "recruiting_roles_write_interview_feedback"
on public.recruiting_interview_feedback
for all
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
)
with check (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);
