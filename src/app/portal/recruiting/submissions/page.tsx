import { AccessDenied } from "@/components/access-denied";
import { SectionCard } from "@/components/cards";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/config/env";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { canManageRecruitingSubmissions } from "@/features/recruiting/permissions";
import { getRecruitingDashboardData } from "@/features/recruiting/search";
import { getRecruitingSettings } from "@/features/recruiting/settings";

import { createRecruitingSubmissionAction, exportRecruitingCsvAction } from "../actions";

export default async function RecruitingSubmissionsPage() {
  const [userContext, dashboardData, settings] = await Promise.all([
    getPortalUserContext(),
    getRecruitingDashboardData(),
    getRecruitingSettings()
  ]);
  const accessState = await getFeatureGovernanceState(userContext, "recruiting-ats");
  const canWrite =
    hasSupabaseConfig() &&
    hasSupabaseServiceRole() &&
    canManageRecruitingSubmissions(userContext) &&
    accessState.actionsEnabled;

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Recruiting access is limited to recruiting and admin roles"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant recruiting permissions in employee profiles to open ATS submission workflows.`}
      />
    );
  }

  return (
    <div className="two-column-grid">
      <SectionCard
        title="Submission ledger"
        description="Client-facing submissions now track template, redactions, status, and generated payload metadata."
      >
        <table>
          <thead>
            <tr>
              <th>Candidate</th>
              <th>Role</th>
              <th>Status</th>
              <th>Template</th>
              <th>Redactions</th>
            </tr>
          </thead>
          <tbody>
            {dashboardData.submissions.length > 0 ? (
              dashboardData.submissions.map((submission) => (
                <tr key={submission.id}>
                  <td>{submission.candidateName}</td>
                  <td>{submission.jobTitle}</td>
                  <td>{submission.status ?? "Sent"}</td>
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
                <td colSpan={5}>No submissions recorded yet.</td>
              </tr>
            )}
          </tbody>
        </table>
        <form action={exportRecruitingCsvAction}>
          <input type="hidden" name="kind" value="submissions" />
          <button type="submit" className="button-secondary">
            Export Submissions CSV
          </button>
        </form>
      </SectionCard>

      <SectionCard
        title="Generate submission"
        description="Templates and redaction presets are now ATS settings, not page-local assumptions."
      >
        <form action={createRecruitingSubmissionAction} className="stack-form">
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
            <span>Submitted to</span>
            <input name="submittedTo" type="text" placeholder="Client Program Office" />
          </label>
          <label className="field">
            <span>Template</span>
            <select name="templateName" defaultValue={settings.submissionTemplates[0]?.name ?? ""}>
              {settings.submissionTemplates.map((template) => (
                <option key={template.key} value={template.name}>
                  {template.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Redaction preset</span>
            <select name="presetKey" defaultValue={settings.redactionPresets[0]?.key ?? ""}>
              {settings.redactionPresets.map((preset) => (
                <option key={preset.key} value={preset.key}>
                  {preset.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Status</span>
            <select name="status" defaultValue="Draft">
              <option value="Draft">Draft</option>
              <option value="Reviewed">Reviewed</option>
              <option value="Sent">Sent</option>
            </select>
          </label>
          <label className="field">
            <span>Sent at</span>
            <input name="sentAt" type="date" />
          </label>
          <label className="field">
            <span>Additional redacted fields</span>
            <input
              name="redactedFields"
              type="text"
              placeholder="phone, home_address, compensation_history"
            />
          </label>
          <button type="submit" className="button" disabled={!canWrite}>
            {canWrite
              ? "Save Submission"
              : "Submissions Role + Supabase Service Role Required"}
          </button>
        </form>
      </SectionCard>
    </div>
  );
}
