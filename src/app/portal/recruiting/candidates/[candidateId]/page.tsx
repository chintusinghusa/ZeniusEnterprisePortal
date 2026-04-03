import Link from "next/link";
import type { Route } from "next";

import { AccessDenied } from "@/components/access-denied";
import { MetricCard, SectionCard } from "@/components/cards";
import { RecruitingDraftForm } from "@/components/recruiting-draft-form";
import {
  hasSupabaseConfig,
  hasSupabaseServiceRole
} from "@/config/env";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { hasCapability, roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { getRecruitingCandidateDetail } from "@/features/recruiting/data";

import {
  canManageRecruitingCandidates,
  canManageRecruitingPipeline
} from "@/features/recruiting/permissions";
import {
  createRecruitingCandidateNoteAction,
  createRecruitingInterviewFeedbackAction,
  updateRecruitingCandidateAction,
  updateRecruitingApplicationStageAction
} from "../../actions";

type CandidateDetailPageProps = {
  params: Promise<{
    candidateId: string;
  }>;
  searchParams?: Promise<{
    status?: string;
    message?: string;
  }>;
};

const applicationStages = [
  "Pipeline",
  "Review",
  "Hiring Manager Review",
  "Panel Interview",
  "Interview",
  "Submitted",
  "Offer Pending",
  "Closed"
] as const;

export default async function CandidateDetailPage({
  params,
  searchParams
}: CandidateDetailPageProps) {
  const fallbackSearchParams: NonNullable<CandidateDetailPageProps["searchParams"]> =
    Promise.resolve({});
  const [{ candidateId }, userContext, resolvedSearchParams] = await Promise.all([
    params,
    getPortalUserContext(),
    searchParams ?? fallbackSearchParams
  ]);
  const accessState = await getFeatureGovernanceState(userContext, "recruiting-ats");
  const canManage = hasCapability(userContext.capabilities, "recruiting.manage");
  const canManageCandidate = canManageRecruitingCandidates(userContext);
  const canManagePipeline = canManageRecruitingPipeline(userContext);
  const canWrite =
    hasSupabaseConfig() &&
    hasSupabaseServiceRole() &&
    canManage &&
    accessState.actionsEnabled;

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Recruiting access is limited to recruiting and admin roles"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant recruiting permissions in employee profiles to open candidate profiles.`}
      />
    );
  }

  const detail = await getRecruitingCandidateDetail(candidateId);

  if (!detail) {
    return (
      <section className="panel empty-state">
        <p className="eyebrow">ATS</p>
        <h3>Candidate not found</h3>
        <p>The requested candidate profile is not available in the current data source.</p>
        <Link href={"/portal/recruiting" as Route} className="button-secondary">
          Back to ATS
        </Link>
      </section>
    );
  }

  const { candidate, applications, candidateNotes, feedback, activity, submissions, matches, source } = detail;
  const { status, message } = resolvedSearchParams;
  const returnTo = `/portal/recruiting/candidates/${candidate.id}`;

  return (
    <div>
      <section className="metrics-grid">
        <MetricCard
          label="Applications"
          value={String(applications.length)}
          detail="Active ATS pipeline entries linked to this candidate."
        />
        <MetricCard
          label="Submissions"
          value={String(submissions.length)}
          detail="Client-ready submissions recorded for this profile."
        />
        <MetricCard
          label="Recruiter notes"
          value={String(candidateNotes.length)}
          detail="Private collaboration notes tied directly to this candidate."
        />
        <MetricCard
          label="Source"
          value={candidate.source ?? "Unknown"}
          detail="Primary recruiting source for this candidate."
        />
        <MetricCard
          label="Freshness"
          value={
            candidate.profileFreshnessDays === null
              ? "Unknown"
              : `${candidate.profileFreshnessDays}d`
          }
          detail="Profile freshness indicator from the ATS."
        />
        <MetricCard
          label="Top Match"
          value={matches[0] ? `${matches[0].score}` : "N/A"}
          detail="Highest current candidate-job match score."
        />
        <MetricCard
          label="Activity"
          value={String(activity.length)}
          detail="Timeline entries across pipeline changes, notes, and submissions."
        />
        <MetricCard
          label="Feedback"
          value={String(feedback.length)}
          detail="Interviewer recommendations and written feedback."
        />
      </section>

      <section className="two-column-grid">
        <SectionCard
          title="Candidate profile"
          description="A recruiter-facing summary of core profile details, sourcing, and search-friendly metadata."
        >
          <div className="detail-grid">
            <div>
              <p className="metric-label">Name</p>
              <strong>{candidate.fullName}</strong>
            </div>
            <div>
              <p className="metric-label">Email</p>
              <strong>{candidate.email ?? "Not set"}</strong>
            </div>
            <div>
              <p className="metric-label">Phone</p>
              <strong>{candidate.phone ?? "Not set"}</strong>
            </div>
            <div>
              <p className="metric-label">Location</p>
              <strong>{candidate.location ?? "Not set"}</strong>
            </div>
            <div>
              <p className="metric-label">Resume</p>
              <strong>{candidate.resumeFileName ?? candidate.resumeUrl ?? "Not set"}</strong>
            </div>
            <div>
              <p className="metric-label">Owner</p>
              <strong>{candidate.ownerName ?? "Unassigned"}</strong>
            </div>
          </div>
          <div className={`status-banner ${status === "error" ? "status-banner-error" : ""}`}>
            <strong>Profile mode:</strong> {source === "supabase" ? "Supabase" : "demo fallback"}
            <span>
              {message ??
                (canWrite
                  ? "Recruiters can update stages and add notes from this page."
                  : `Viewing only. Rollout ${accessState.rolloutState}; provisioning ${accessState.provisioningState}.`)}
            </span>
          </div>
          <ul>
            <li>Role context: {roleLabels[userContext.role]}</li>
            <li>Skills summary: {candidate.skillsSummary ?? "Not set"}</li>
            <li>Status: {candidate.candidateStatus ?? "Active"}</li>
          </ul>
          <Link href={"/portal/recruiting" as Route} className="button-secondary">
            Back to ATS
          </Link>
        </SectionCard>

        <SectionCard
          title="Update candidate record"
          description="Resume metadata, ownership, and candidate status now live on the profile."
        >
          <RecruitingDraftForm
            action={updateRecruitingCandidateAction}
            draftKey={`recruiting:candidates:edit:${candidate.id}`}
          >
            <input type="hidden" name="candidateId" value={candidate.id} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <label className="field">
              <span>Full name</span>
              <input name="fullName" type="text" defaultValue={candidate.fullName} />
            </label>
            <label className="field">
              <span>Email</span>
              <input name="email" type="email" defaultValue={candidate.email ?? ""} />
            </label>
            <label className="field">
              <span>Phone</span>
              <input name="phone" type="text" defaultValue={candidate.phone ?? ""} />
            </label>
            <label className="field">
              <span>Source</span>
              <input name="source" type="text" defaultValue={candidate.source ?? ""} />
            </label>
            <label className="field">
              <span>Location</span>
              <input name="location" type="text" defaultValue={candidate.location ?? ""} />
            </label>
            <label className="field">
              <span>Resume URL</span>
              <input name="resumeUrl" type="url" defaultValue={candidate.resumeUrl ?? ""} />
            </label>
            <label className="field">
              <span>Resume file name</span>
              <input
                name="resumeFileName"
                type="text"
                defaultValue={candidate.resumeFileName ?? ""}
              />
            </label>
            <label className="field">
              <span>Status</span>
              <input
                name="candidateStatus"
                type="text"
                defaultValue={candidate.candidateStatus ?? "Active"}
              />
            </label>
            <label className="field">
              <span>Owner</span>
              <input name="ownerName" type="text" defaultValue={candidate.ownerName ?? ""} />
            </label>
            <label className="field">
              <span>Profile freshness days</span>
              <input
                name="profileFreshnessDays"
                type="number"
                defaultValue={candidate.profileFreshnessDays ?? 0}
              />
            </label>
            <label className="field">
              <span>Skills summary</span>
              <textarea
                name="skillsSummary"
                rows={4}
                defaultValue={candidate.skillsSummary ?? ""}
              />
            </label>
            <button type="submit" className="button" disabled={!canWrite || !canManageCandidate}>
              {canWrite && canManageCandidate
                ? "Update Candidate"
                : "Candidates Manage Role + Supabase Service Role Required"}
            </button>
          </RecruitingDraftForm>
        </SectionCard>

        <SectionCard
          title="Application history"
          description="Current ATS pipeline entries associated with this candidate, including stage-change controls for recruiting collaboration."
        >
          <div className="list-stack">
            {applications.map((application) => (
              <article key={application.id} className="timeline-item">
                <div className="timeline-meta">
                  <strong>{application.jobTitle}</strong>
                  <span>
                    {application.clientName ?? "Client not set"} • Stage: {application.stage} •
                    Submission ready: {application.submissionReady ? " Yes" : " No"}
                  </span>
                </div>
                <RecruitingDraftForm
                  action={updateRecruitingApplicationStageAction}
                  className="compact-form"
                  draftKey={`recruiting:pipeline:stage:${application.id}`}
                >
                  <input type="hidden" name="applicationId" value={application.id} />
                  <input type="hidden" name="returnTo" value={returnTo} />
                  <div className="detail-grid">
                    <label className="field">
                      <span>Next stage</span>
                      <select name="stage" defaultValue={application.stage}>
                        {applicationStages.map((stage) => (
                          <option key={stage} value={stage}>
                            {stage}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span>Updated by</span>
                      <input
                        name="actorName"
                        type="text"
                        placeholder="Recruiter or interviewer"
                        defaultValue={roleLabels[userContext.role]}
                      />
                    </label>
                  </div>
                  <label className="field">
                    <span>Handoff note</span>
                    <textarea
                      name="note"
                      rows={3}
                      placeholder="Capture why the stage changed, what the interviewer should know, or what needs follow-up."
                    />
                  </label>
                  <button
                    type="submit"
                    className="button"
                    disabled={!canWrite || !canManagePipeline}
                  >
                    {canWrite
                      ? "Update Stage"
                      : "Pipeline Manage Role + Supabase Service Role Required"}
                  </button>
                </RecruitingDraftForm>
              </article>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Interview feedback"
          description="Optional interviewer feedback is now captured directly in the candidate profile."
        >
          <RecruitingDraftForm
            action={createRecruitingInterviewFeedbackAction}
            draftKey={`recruiting:pipeline:feedback:${candidate.id}`}
          >
            <input type="hidden" name="returnTo" value={returnTo} />
            <label className="field">
              <span>Application</span>
              <select name="applicationId" defaultValue={applications[0]?.id ?? ""}>
                {applications.map((application) => (
                  <option key={application.id} value={application.id}>
                    {application.jobTitle}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Interviewer</span>
              <input name="interviewerName" type="text" placeholder="Hiring Manager" />
            </label>
            <label className="field">
              <span>Recommendation</span>
              <select name="recommendation" defaultValue="Advance">
                <option value="Advance">Advance</option>
                <option value="Hold">Hold</option>
                <option value="Decline">Decline</option>
              </select>
            </label>
            <label className="field">
              <span>Feedback</span>
              <textarea
                name="notes"
                rows={4}
                placeholder="Summarize strengths, gaps, and follow-up guidance."
              />
            </label>
            <button
              type="submit"
              className="button"
              disabled={!canWrite || !canManagePipeline || applications.length === 0}
            >
              {canWrite && canManagePipeline
                ? "Save Feedback"
                : "Pipeline Manage Role + Supabase Service Role Required"}
            </button>
          </RecruitingDraftForm>
          <div className="list-stack">
            {feedback.length > 0 ? (
              feedback.map((entry) => (
                <article key={entry.id} className="timeline-item">
                  <div className="timeline-meta">
                    <strong>
                      {entry.interviewerName} · {entry.recommendation}
                    </strong>
                    <span>
                      {entry.jobTitle}
                      {entry.createdAt ? ` • ${entry.createdAt}` : ""}
                    </span>
                  </div>
                  <p>{entry.notes}</p>
                </article>
              ))
            ) : (
              <p>No interviewer feedback has been recorded yet.</p>
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Recruiter notes"
          description="Private collaboration notes for handoffs, risk flags, and interview context."
        >
          <RecruitingDraftForm
            action={createRecruitingCandidateNoteAction}
            draftKey={`recruiting:candidates:notes:${candidate.id}`}
          >
            <input type="hidden" name="candidateId" value={candidate.id} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <label className="field">
              <span>Author</span>
              <input
                name="authorName"
                type="text"
                placeholder="Recruiter or interviewer"
                defaultValue={roleLabels[userContext.role]}
              />
            </label>
            <label className="field">
              <span>Note</span>
              <textarea
                name="note"
                rows={4}
                placeholder="Capture interview prep, client preferences, risk flags, or next-step context."
              />
            </label>
            <button type="submit" className="button" disabled={!canWrite}>
              {canWrite
                ? "Save Recruiter Note"
                : "Recruiting Manage Role + Supabase Service Role Required"}
            </button>
          </RecruitingDraftForm>
          <div className="list-stack">
            {candidateNotes.length > 0 ? (
              candidateNotes.map((note) => (
                <article key={note.id} className="timeline-item">
                  <div className="timeline-meta">
                    <strong>{note.authorName}</strong>
                    <span>{note.createdAt ?? "Timestamp unavailable"}</span>
                  </div>
                  <p>{note.note}</p>
                </article>
              ))
            ) : (
              <p>No recruiter notes recorded yet.</p>
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Recommended roles"
          description="Transparent ATS scoring based on overlapping keywords, location fit, and hiring priority."
        >
          <div className="list-stack">
            {matches.map((match) => (
              <article key={match.jobId} className="match-card">
                <div className="match-score">{match.score}</div>
                <div className="match-copy">
                  <strong>{match.jobTitle}</strong>
                  <p>{match.clientName ?? "Internal / client not set"}</p>
                  <p>{match.reasons.join(" • ")}</p>
                </div>
              </article>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Submission history"
          description="Client-facing submissions recorded for this candidate, including template and redaction tracking."
        >
          <table>
            <thead>
              <tr>
                <th>Role</th>
                <th>Submitted to</th>
                <th>Template</th>
                <th>Redactions</th>
              </tr>
            </thead>
            <tbody>
              {submissions.length > 0 ? (
                submissions.map((submission) => (
                  <tr key={submission.id}>
                    <td>{submission.jobTitle}</td>
                    <td>{submission.submittedTo ?? "Not set"}</td>
                    <td>{submission.templateName ?? "Not set"}</td>
                    <td>
                      {submission.redactedFields.length > 0
                        ? submission.redactedFields.join(", ")
                        : "None"}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>No submissions recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </SectionCard>

        <SectionCard
          title="Activity timeline"
          description="A timestamped history of ATS changes so recruiters and interviewers can see handoffs and momentum at a glance."
        >
          <div className="list-stack">
            {activity.length > 0 ? (
              activity.map((event) => (
                <article key={event.id} className="timeline-item">
                  <div className="timeline-meta">
                    <strong>{event.headline}</strong>
                    <span>
                      {event.actorName}
                      {event.jobTitle ? ` • ${event.jobTitle}` : ""}
                      {event.stageLabel ? ` • ${event.stageLabel}` : ""}
                      {` • ${event.createdAt}`}
                    </span>
                  </div>
                  <p>{event.detail}</p>
                </article>
              ))
            ) : (
              <p>No activity has been recorded for this candidate yet.</p>
            )}
          </div>
        </SectionCard>
      </section>
    </div>
  );
}
