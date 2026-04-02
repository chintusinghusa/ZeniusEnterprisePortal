create table if not exists public.job_board_activity_events (
  id uuid primary key default gen_random_uuid(),
  requisition_id uuid references public.job_requisitions(id) on delete cascade,
  provider_key text not null,
  board_name text not null,
  activity_type text not null,
  headline text not null,
  detail text,
  candidate_name text,
  application_stage text,
  occurred_at timestamptz not null default timezone('utc', now()),
  raw_payload jsonb not null default '{}'::jsonb
);
