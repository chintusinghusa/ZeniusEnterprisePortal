alter table public.job_board_postings
  add column if not exists provider_key text,
  add column if not exists published_at timestamptz,
  add column if not exists publish_url text,
  add column if not exists last_error text;

create unique index if not exists job_board_postings_requisition_provider_idx
  on public.job_board_postings (requisition_id, provider_key);
