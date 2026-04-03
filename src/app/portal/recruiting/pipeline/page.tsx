import { AccessDenied } from "@/components/access-denied";
import { SectionCard } from "@/components/cards";
import { RecruitingDraftForm } from "@/components/recruiting-draft-form";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/config/env";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { canManageRecruitingPipeline } from "@/features/recruiting/permissions";
import {
  getRecruitingDashboardData,
  getRecruitingPipelineSummary
} from "@/features/recruiting/data";
import { getRecruitingSettings } from "@/features/recruiting/settings";

import {
  createRecruitingApplicationAction,
  createRecruitingInterviewFeedbackAction
} from "../actions";

export default async function RecruitingPipelinePage() {
  const [userContext, dashboardData, settings] = await Promise.all([
    getPortalUserContext(),
    getRecruitingDashboardData(),
    getRecruitingSettings()
  ]);
  const accessState = await getFeatureGovernanceState(userContext, "recruiting-ats");
  const canWrite =
    hasSupabaseConfig() &&
    hasSupabaseServiceRole() &&
    canManageRecruitingPipeline(userContext) &&
    accessState.actionsEnabled;
  const stageSummary = getRecruitingPipelineSummary(
    dashboardData.applications,
    settings.stageDefinitions
  );

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Recruiting access is limited to recruiting and admin roles"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant recruiting permissions in employee profiles to open ATS pipeline workflows.`}
      />
    );
  }

  return (
    <div className="two-column-grid">
      <SectionCard
        title="Stage workload"
        description="Interview-visible stages are driven from ATS settings and shown here as workload cards."
      >
        <div className="insight-grid">
          {stageSummary.map((stage) => (
            <article key={stage.stage} className="insight-card">
              <strong>{stage.stage}</strong>
              <p>{stage.count} candidates</p>
              <p>{stage.interviewerVisible ? "Interview-visible" : "Recruiter-only"}</p>
            </article>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Application queue"
        description="Handoffs, interviewer ownership, and submission readiness now stay visible in one place."
      >
        <table>
          <thead>
            <tr>
              <th>Candidate</th>
              <th>Role</th>
              <th>Stage</th>
              <th>Owner</th>
              <th>Submission ready</th>
            </tr>
          </thead>
          <tbody>
            {dashboardData.applications.map((application) => (
              <tr key={application.id}>
                <td>{application.candidateName}</td>
                <td>{application.jobTitle}</td>
                <td>{application.stage}</td>
                <td>{application.interviewerOwner ?? "Not set"}</td>
                <td>{application.submissionReady ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>

      <SectionCard
        title="Add to pipeline"
        description="Create candidate-to-job pipeline entries from the dedicated workflow route."
      >
        <RecruitingDraftForm
          action={createRecruitingApplicationAction}
          draftKey="recruiting:pipeline:create-application"
        >
          <label className="field">
            <span>Job requisition</span>
            <select name="requisitionId" defaultValue="">
              <option value="" disabled>
                Select a job
              </option>
              {dashboardData.jobs
                .filter((job) => !job.archivedAt)
                .map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title}
                  </option>
                ))}
            </select>
          </label>
          <label className="field">
            <span>Candidate</span>
            <select name="candidateId" defaultValue="">
              <option value="" disabled>
                Select a candidate
              </option>
              {dashboardData.candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.fullName}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Stage</span>
            <select name="stage" defaultValue={settings.stageDefinitions[0]?.label ?? "Pipeline"}>
              {settings.stageDefinitions.map((definition) => (
                <option key={definition.key} value={definition.label}>
                  {definition.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="button" disabled={!canWrite}>
            {canWrite ? "Save Application" : "Pipeline Manage Role + Supabase Service Role Required"}
          </button>
        </RecruitingDraftForm>
      </SectionCard>

      <SectionCard
        title="Interview feedback"
        description="Optional feedback capture keeps interviewer perspective in the ATS without requiring a full scheduling product."
      >
        <RecruitingDraftForm
          action={createRecruitingInterviewFeedbackAction}
          draftKey="recruiting:pipeline:interview-feedback"
        >
          <label className="field">
            <span>Application</span>
            <select name="applicationId" defaultValue="">
              <option value="" disabled>
                Select an application
              </option>
              {dashboardData.applications.map((application) => (
                <option key={application.id} value={application.id}>
                  {application.candidateName} - {application.jobTitle}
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
            <span>Notes</span>
            <textarea
              name="notes"
              rows={4}
              placeholder="Share interviewer notes, strengths, risks, and handoff context."
            />
          </label>
          <button type="submit" className="button" disabled={!canWrite}>
            {canWrite ? "Save Feedback" : "Pipeline Manage Role + Supabase Service Role Required"}
          </button>
        </RecruitingDraftForm>
      </SectionCard>
    </div>
  );
}
