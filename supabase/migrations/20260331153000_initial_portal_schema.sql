create extension if not exists "pgcrypto";

create table if not exists public.employee_profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id text unique not null,
  email text unique not null,
  full_name text,
  role text not null default 'employee',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.teaming_partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  focus_area text,
  socio_status text,
  region text,
  notes text,
  created_by uuid references public.employee_profiles(id),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.teaming_pursuits (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  customer_name text,
  stage text not null default 'pipeline',
  owner_profile_id uuid references public.employee_profiles(id),
  due_date date,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.teaming_pursuit_partners (
  pursuit_id uuid not null references public.teaming_pursuits(id) on delete cascade,
  partner_id uuid not null references public.teaming_partners(id) on delete cascade,
  role text,
  primary key (pursuit_id, partner_id)
);

create table if not exists public.job_requisitions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  department text,
  status text not null default 'draft',
  hiring_manager_profile_id uuid references public.employee_profiles(id),
  location text,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  phone text,
  source text,
  resume_url text,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.candidate_applications (
  id uuid primary key default gen_random_uuid(),
  requisition_id uuid not null references public.job_requisitions(id) on delete cascade,
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  stage text not null default 'applied',
  recruiter_profile_id uuid references public.employee_profiles(id),
  created_at timestamptz not null default timezone('utc', now()),
  unique (requisition_id, candidate_id)
);

create table if not exists public.integration_connections (
  id uuid primary key default gen_random_uuid(),
  provider_key text not null,
  display_name text not null,
  status text not null default 'planned',
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.sync_runs (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.integration_connections(id) on delete cascade,
  status text not null default 'queued',
  started_at timestamptz,
  completed_at timestamptz,
  details jsonb not null default '{}'::jsonb
);

