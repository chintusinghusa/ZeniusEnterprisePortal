alter table public.employee_profiles
  drop constraint if exists employee_profiles_role_check;

alter table public.employee_profiles
  add constraint employee_profiles_role_check
  check (role in ('employee', 'recruiter', 'recruiting_manager', 'growth_manager', 'platform_admin'));

create or replace function public.current_employee_role()
returns text
language sql
stable
as $$
  select coalesce(
    (
      select ep.role
      from public.employee_profiles ep
      where lower(ep.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      limit 1
    ),
    'employee'
  );
$$;

create or replace function public.has_role(required_role text)
returns boolean
language sql
stable
as $$
  select public.current_employee_role() = required_role
    or public.current_employee_role() = 'platform_admin';
$$;

alter table public.employee_profiles enable row level security;
alter table public.teaming_partners enable row level security;
alter table public.teaming_pursuits enable row level security;
alter table public.job_requisitions enable row level security;
alter table public.candidates enable row level security;
alter table public.candidate_applications enable row level security;
alter table public.job_notes enable row level security;
alter table public.job_board_postings enable row level security;
alter table public.candidate_submissions enable row level security;
alter table public.integration_connections enable row level security;
alter table public.sync_runs enable row level security;

drop policy if exists "employee_profiles_self_or_admin_select" on public.employee_profiles;
create policy "employee_profiles_self_or_admin_select"
on public.employee_profiles
for select
using (
  lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  or public.has_role('platform_admin')
);

drop policy if exists "employee_profiles_admin_update" on public.employee_profiles;
create policy "employee_profiles_admin_update"
on public.employee_profiles
for all
using (public.has_role('platform_admin'))
with check (public.has_role('platform_admin'));

drop policy if exists "teaming_growth_read" on public.teaming_partners;
create policy "teaming_growth_read"
on public.teaming_partners
for select
using (public.has_role('growth_manager'));

drop policy if exists "teaming_growth_write" on public.teaming_partners;
create policy "teaming_growth_write"
on public.teaming_partners
for all
using (public.has_role('growth_manager'))
with check (public.has_role('growth_manager'));

drop policy if exists "teaming_pursuits_growth_read" on public.teaming_pursuits;
create policy "teaming_pursuits_growth_read"
on public.teaming_pursuits
for select
using (public.has_role('growth_manager'));

drop policy if exists "teaming_pursuits_growth_write" on public.teaming_pursuits;
create policy "teaming_pursuits_growth_write"
on public.teaming_pursuits
for all
using (public.has_role('growth_manager'))
with check (public.has_role('growth_manager'));

drop policy if exists "recruiting_roles_read_jobs" on public.job_requisitions;
create policy "recruiting_roles_read_jobs"
on public.job_requisitions
for select
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_write_jobs" on public.job_requisitions;
create policy "recruiting_roles_write_jobs"
on public.job_requisitions
for all
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
)
with check (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_read_candidates" on public.candidates;
create policy "recruiting_roles_read_candidates"
on public.candidates
for select
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_write_candidates" on public.candidates;
create policy "recruiting_roles_write_candidates"
on public.candidates
for all
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
)
with check (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_read_applications" on public.candidate_applications;
create policy "recruiting_roles_read_applications"
on public.candidate_applications
for select
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_write_applications" on public.candidate_applications;
create policy "recruiting_roles_write_applications"
on public.candidate_applications
for all
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
)
with check (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_read_notes" on public.job_notes;
create policy "recruiting_roles_read_notes"
on public.job_notes
for select
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_write_notes" on public.job_notes;
create policy "recruiting_roles_write_notes"
on public.job_notes
for all
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
)
with check (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_read_postings" on public.job_board_postings;
create policy "recruiting_roles_read_postings"
on public.job_board_postings
for select
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_write_postings" on public.job_board_postings;
create policy "recruiting_roles_write_postings"
on public.job_board_postings
for all
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
)
with check (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_read_submissions" on public.candidate_submissions;
create policy "recruiting_roles_read_submissions"
on public.candidate_submissions
for select
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "recruiting_roles_write_submissions" on public.candidate_submissions;
create policy "recruiting_roles_write_submissions"
on public.candidate_submissions
for all
using (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
)
with check (
  public.has_role('recruiter')
  or public.has_role('recruiting_manager')
);

drop policy if exists "integration_manager_read" on public.integration_connections;
create policy "integration_manager_read"
on public.integration_connections
for select
using (
  public.has_role('recruiting_manager')
  or public.has_role('growth_manager')
);

drop policy if exists "integration_admin_write" on public.integration_connections;
create policy "integration_admin_write"
on public.integration_connections
for all
using (public.has_role('platform_admin'))
with check (public.has_role('platform_admin'));

drop policy if exists "sync_runs_manager_read" on public.sync_runs;
create policy "sync_runs_manager_read"
on public.sync_runs
for select
using (
  public.has_role('recruiting_manager')
  or public.has_role('growth_manager')
);

drop policy if exists "sync_runs_admin_write" on public.sync_runs;
create policy "sync_runs_admin_write"
on public.sync_runs
for all
using (public.has_role('platform_admin'))
with check (public.has_role('platform_admin'));
