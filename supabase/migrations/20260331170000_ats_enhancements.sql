alter table public.job_requisitions
  add column if not exists internal_job_id text,
  add column if not exists client_name text,
  add column if not exists priority text not null default 'Medium',
  add column if not exists description text,
  add column if not exists archived_at timestamptz;

alter table public.candidates
  add column if not exists location text,
  add column if not exists skills_summary text,
  add column if not exists profile_freshness_days integer;

alter table public.candidate_applications
  add column if not exists submission_ready boolean not null default false;

create table if not exists public.job_notes (
  id uuid primary key default gen_random_uuid(),
  requisition_id uuid not null references public.job_requisitions(id) on delete cascade,
  author_profile_id uuid references public.employee_profiles(id),
  note text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.job_board_postings (
  id uuid primary key default gen_random_uuid(),
  requisition_id uuid not null references public.job_requisitions(id) on delete cascade,
  board_name text not null,
  posting_status text not null default 'draft',
  expires_at timestamptz,
  external_posting_id text,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.candidate_submissions (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.candidate_applications(id) on delete cascade,
  template_name text,
  submitted_to text,
  sent_at timestamptz,
  redacted_fields jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);
