import Link from "next/link";
import type { Route } from "next";

import { AccessDenied } from "@/components/access-denied";
import { MetricCard, SectionCard } from "@/components/cards";
import { RecruitingDraftForm } from "@/components/recruiting-draft-form";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/config/env";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { getPriorityTone, recruitingPriorityOptions } from "@/features/recruiting/catalog";
import { canManageRecruitingJobs } from "@/features/recruiting/permissions";
import { getRecruitingJobDetail } from "@/features/recruiting/jobs";

import { archiveRecruitingJobAction, updateRecruitingJobAction } from "../../actions";

type RecruitingJobDetailPageProps = {
  params: Promise<{
    jobId: string;
  }>;
};

export default async function RecruitingJobDetailPage({
  params
}: RecruitingJobDetailPageProps) {
  const [{ jobId }, userContext] = await Promise.all([params, getPortalUserContext()]);
  const accessState = await getFeatureGovernanceState(userContext, "recruiting-ats");
  const canWrite =
    hasSupabaseConfig() &&
    hasSupabaseServiceRole() &&
    canManageRecruitingJobs(userContext) &&
    accessState.actionsEnabled;

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Recruiting access is limited to recruiting and admin roles"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant recruiting permissions in employee profiles to open ATS jobs.`}
      />
    );
  }

  const detail = await getRecruitingJobDetail(jobId);

  if (!detail) {
    return (
      <section className="panel empty-state">
        <p className="eyebrow">ATS</p>
        <h3>Job not found</h3>
        <p>The requested requisition is not available in the current data source.</p>
        <Link href={"/portal/recruiting/jobs" as Route} className="button-secondary">
          Back to Jobs
        </Link>
      </section>
    );
  }

  const { job, applications, notes, postings, matches } = detail;
  const returnTo = `/portal/recruiting/jobs/${job.id}`;

  return (
    <div>
      <section className="metrics-grid">
        <MetricCard label="Applications" value={String(applications.length)} detail="Candidates currently tied to this requisition." />
        <MetricCard label="Notes" value={String(notes.length)} detail="Recruiting notes and role context." />
        <MetricCard label="Boards" value={String(postings.length)} detail="Board postings and expiry tracking." />
        <MetricCard label="Top Matches" value={String(matches.length)} detail="Ranked shortlist candidates for the role." />
      </section>

      <section className="two-column-grid">
        <SectionCard
          title="Requisition preview"
          description="This is the recruiter-facing quick preview and edit surface for one requisition."
        >
          <div className="detail-grid">
            <div>
              <p className="metric-label">Job ID</p>
              <strong>{job.internalJobId ?? "Not set"}</strong>
            </div>
            <div>
              <p className="metric-label">Priority</p>
              <strong>
                <span className={`status-chip ${getPriorityTone(job.priority)}`}>
                  {job.priority}
                </span>
              </strong>
            </div>
            <div>
              <p className="metric-label">Client</p>
              <strong>{job.clientName ?? "Not set"}</strong>
            </div>
            <div>
              <p className="metric-label">Location</p>
              <strong>{job.location ?? "Not set"}</strong>
            </div>
          </div>
          <p>{job.description ?? "Description not set yet."}</p>
          <Link href={"/portal/recruiting/jobs" as Route} className="button-secondary">
            Back to Jobs
          </Link>
        </SectionCard>

        <SectionCard
          title="Edit requisition"
          description="Job editing and archiving now live in the dedicated requisition route."
        >
          <RecruitingDraftForm
            action={updateRecruitingJobAction}
            draftKey={`recruiting:jobs:edit:${job.id}`}
          >
            <input type="hidden" name="jobId" value={job.id} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <label className="field">
              <span>Internal job ID</span>
              <input name="internalJobId" type="text" defaultValue={job.internalJobId ?? ""} />
            </label>
            <label className="field">
              <span>Job title</span>
              <input name="title" type="text" defaultValue={job.title} required />
            </label>
            <label className="field">
              <span>Client</span>
              <input name="clientName" type="text" defaultValue={job.clientName ?? ""} />
            </label>
            <label className="field">
              <span>Department</span>
              <input name="department" type="text" defaultValue={job.department ?? ""} />
            </label>
            <label className="field">
              <span>Location</span>
              <input name="location" type="text" defaultValue={job.location ?? ""} />
            </label>
            <label className="field">
              <span>Priority</span>
              <select name="priority" defaultValue={job.priority}>
                {recruitingPriorityOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Status</span>
              <input name="status" type="text" defaultValue={job.status} />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea name="description" rows={5} defaultValue={job.description ?? ""} />
            </label>
            <button type="submit" className="button" disabled={!canWrite}>
              {canWrite ? "Update Job" : "Jobs Manage Role + Supabase Service Role Required"}
            </button>
          </RecruitingDraftForm>
          <form action={archiveRecruitingJobAction} className="stack-form compact-form">
            <input type="hidden" name="jobId" value={job.id} />
            <input type="hidden" name="returnTo" value="/portal/recruiting/jobs" />
            <button type="submit" className="button-secondary" disabled={!canWrite}>
              Archive Requisition
            </button>
          </form>
        </SectionCard>

        <SectionCard
          title="Pipeline attached to this job"
          description="Applications tied to this requisition stay visible alongside the role."
        >
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Stage</th>
                <th>Submission ready</th>
              </tr>
            </thead>
            <tbody>
              {applications.length > 0 ? (
                applications.map((application) => (
                  <tr key={application.id}>
                    <td>{application.candidateName}</td>
                    <td>{application.stage}</td>
                    <td>{application.submissionReady ? "Yes" : "No"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3}>No applications are tied to this job yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </SectionCard>

        <SectionCard
          title="Candidate shortlist"
          description="Matching remains explainable with explicit scoring reasons."
        >
          <div className="list-stack">
            {matches.map((match) => (
              <article key={match.candidateId} className="match-card">
                <div className="match-score">{match.score}</div>
                <div className="match-copy">
                  <strong>{match.candidateName}</strong>
                  <p>
                    {match.location ?? "Location not set"}
                    {match.source ? ` • ${match.source}` : ""}
                  </p>
                  <p>{match.reasons.join(" • ")}</p>
                </div>
              </article>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Role notes and board status"
          description="This combines recruiter context and publishing visibility for the requisition."
        >
          <div className="list-stack">
            {notes.map((note) => (
              <article key={note.id} className="timeline-item">
                <div className="timeline-meta">
                  <strong>{note.authorName}</strong>
                  <span>{note.createdAt ?? "Timestamp unavailable"}</span>
                </div>
                <p>{note.note}</p>
              </article>
            ))}
            {notes.length === 0 ? <p>No notes recorded yet.</p> : null}
          </div>
          <table>
            <thead>
              <tr>
                <th>Board</th>
                <th>Status</th>
                <th>Expires</th>
              </tr>
            </thead>
            <tbody>
              {postings.length > 0 ? (
                postings.map((posting) => (
                  <tr key={posting.id}>
                    <td>{posting.boardName}</td>
                    <td>{posting.postingStatus}</td>
                    <td>
                      {posting.expiresAt
                        ? new Date(posting.expiresAt).toLocaleDateString()
                        : "Not set"}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3}>No board postings recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </SectionCard>
      </section>
    </div>
  );
}
