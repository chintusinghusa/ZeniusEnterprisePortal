alter table public.candidate_submissions
  add column if not exists workflow_status text not null default 'draft',
  add column if not exists recruiter_owner_name text,
  add column if not exists recruiter_owner_email text,
  add column if not exists approver_name text,
  add column if not exists approver_email text,
  add column if not exists approval_requested_at timestamptz,
  add column if not exists approved_at timestamptz,
  add column if not exists returned_at timestamptz,
  add column if not exists approval_notes text,
  add column if not exists return_reason text,
  add column if not exists delivery_mode text,
  add column if not exists delivery_recipients text[] not null default '{}'::text[],
  add column if not exists delivery_summary text,
  add column if not exists delivery_error text,
  add column if not exists packet_preview jsonb not null default '{}'::jsonb;

create index if not exists candidate_submissions_workflow_status_idx
  on public.candidate_submissions (workflow_status, created_at desc);

create index if not exists candidate_submissions_delivery_mode_idx
  on public.candidate_submissions (delivery_mode, sent_at desc);
