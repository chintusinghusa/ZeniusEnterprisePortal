import Link from "next/link";
import type { Route } from "next";

import { AccessDenied } from "@/components/access-denied";
import { MetricCard, SectionCard } from "@/components/cards";
import { RecruitingDraftForm } from "@/components/recruiting-draft-form";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/config/env";
import { getConnectorAdapter } from "@/features/platform/connectors";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { canManageRecruitingSubmissions } from "@/features/recruiting/permissions";
import { getRecruitingDashboardData } from "@/features/recruiting/search";
import { getRecruitingSettings } from "@/features/recruiting/settings";

import {
  createRecruitingSubmissionAction
} from "../actions";

type RecruitingSubmissionsPageProps = {
  searchParams?: Promise<{
    status?: string;
    message?: string;
  }>;
};

export default async function RecruitingSubmissionsPage({
  searchParams
}: RecruitingSubmissionsPageProps) {
  const fallbackSearchParams: NonNullable<RecruitingSubmissionsPageProps["searchParams"]> =
    Promise.resolve({});
  const [userContext, dashboardData, settings, graphReadiness, resolvedSearchParams] =
    await Promise.all([
      getPortalUserContext(),
      getRecruitingDashboardData(),
      getRecruitingSettings(),
      getConnectorAdapter("microsoft-graph")?.getReadiness(),
      searchParams ?? fallbackSearchParams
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

  const draftSubmissions = dashboardData.submissions.filter(
    (submission) => submission.workflowStatus === "draft" || submission.workflowStatus === "returned"
  );
  const reviewQueue = dashboardData.submissions.filter(
    (submission) => submission.workflowStatus === "in_review"
  );
  const approvedQueue = dashboardData.submissions.filter(
    (submission) => submission.workflowStatus === "approved"
  );
  const sentQueue = dashboardData.submissions.filter(
    (submission) => submission.workflowStatus === "sent"
  );

  return (
    <div>
      <section className="metrics-grid">
        <MetricCard
          label="Drafts"
          value={String(draftSubmissions.length)}
          detail="Submissions still being refined or returned for revision."
        />
        <MetricCard
          label="Awaiting approval"
          value={String(reviewQueue.length)}
          detail="Packets waiting for recruiting manager approval."
        />
        <MetricCard
          label="Approved"
          value={String(approvedQueue.length)}
          detail="Send-ready packets awaiting manual or Graph delivery."
        />
        <MetricCard
          label="Sent"
          value={String(sentQueue.length)}
          detail="Submission deliveries already completed and logged."
        />
      </section>

      <section className="two-column-grid">
        <SectionCard
          title="Submission delivery mode"
          description="Recruiters can now move submissions through draft, approval, and delivery instead of only storing one-off records."
        >
          <div className={`status-banner ${resolvedSearchParams.status === "error" ? "status-banner-error" : ""}`}>
            <strong>Graph delivery:</strong> {graphReadiness?.ready ? "ready" : "manual/export fallback"}
            <span>
              {resolvedSearchParams.message ??
                (graphReadiness?.summary ??
                  "Microsoft Graph mail send is not configured, so approved packets can still be exported or marked delivered manually.")}
            </span>
          </div>
          <ul>
            <li>Manager approval is required before a packet can be sent.</li>
            <li>Templates and redaction presets now drive packet previews and delivery metadata.</li>
            <li>Approved packets can be sent through Microsoft Graph or handled by manual/export delivery.</li>
          </ul>
        </SectionCard>

        <SectionCard
          title="Generate submission"
          description="Create a recruiter-owned draft packet, then continue refinement in the submission workspace."
        >
          <RecruitingDraftForm
            action={createRecruitingSubmissionAction}
            draftKey="recruiting:submissions:create"
          >
            <input type="hidden" name="returnTo" value="/portal/recruiting/submissions" />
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
              <input name="submittedTo" type="text" placeholder="client@agency.gov" />
            </label>
            <label className="field">
              <span>Delivery recipients</span>
              <input
                name="deliveryRecipients"
                type="text"
                placeholder="client@agency.gov, delivery.alias@agency.gov"
              />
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
              <span>Initial workflow state</span>
              <select name="status" defaultValue="draft">
                <option value="draft">Draft</option>
                <option value="in_review">Request Approval</option>
              </select>
            </label>
            <label className="field">
              <span>Summary override</span>
              <textarea
                name="summaryOverride"
                rows={4}
                placeholder="Optional polished client-facing summary."
              />
            </label>
            <label className="field">
              <span>Recruiter notes</span>
              <textarea
                name="recruiterNotes"
                rows={4}
                placeholder="Internal context to preserve inside the delivery workspace."
              />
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
                ? "Create Submission Draft"
                : "Submissions Role + Supabase Service Role Required"}
            </button>
          </RecruitingDraftForm>
        </SectionCard>

        <SectionCard
          title="Approval queue"
          description="Recruiting managers can jump straight into the review workspace from here."
        >
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Role</th>
                <th>Requested</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {reviewQueue.length > 0 ? (
                reviewQueue.map((submission) => (
                  <tr key={submission.id}>
                    <td>{submission.candidateName}</td>
                    <td>{submission.jobTitle}</td>
                    <td>
                      {submission.approvalRequestedAt
                        ? new Date(submission.approvalRequestedAt).toLocaleString()
                        : "Pending"}
                    </td>
                    <td>
                      <Link
                        href={`/portal/recruiting/submissions/${submission.id}` as Route}
                        className="table-link"
                      >
                        Review Packet
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>No submissions are awaiting approval right now.</td>
                </tr>
              )}
            </tbody>
          </table>
        </SectionCard>

        <SectionCard
          title="Submission queue"
          description="The delivery workspace groups drafts, approved packets, and sent history without leaving the ATS."
        >
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Role</th>
                <th>Workflow</th>
                <th>Delivery</th>
                <th>Open</th>
              </tr>
            </thead>
            <tbody>
              {dashboardData.submissions.length > 0 ? (
                dashboardData.submissions.map((submission) => (
                  <tr key={submission.id}>
                    <td>{submission.candidateName}</td>
                    <td>{submission.jobTitle}</td>
                    <td>{submission.workflowStatus.replaceAll("_", " ")}</td>
                    <td>{submission.deliveryMode ?? "Pending"}</td>
                    <td>
                      <Link
                        href={`/portal/recruiting/submissions/${submission.id}` as Route}
                        className="table-link"
                      >
                        Open Workspace
                      </Link>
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
        </SectionCard>

        <SectionCard
          title="Approved but unsent"
          description="Approved packets can be delivered from the detail page or escalated back into manager review."
        >
          <div className="list-stack">
            {approvedQueue.length > 0 ? (
              approvedQueue.map((submission) => (
                <article key={submission.id} className="timeline-item">
                  <div className="timeline-meta">
                    <strong>
                      {submission.candidateName} · {submission.jobTitle}
                    </strong>
                    <span>
                      {submission.submittedTo ?? "Client recipient pending"}
                      {submission.approvedAt
                        ? ` · approved ${new Date(submission.approvedAt).toLocaleString()}`
                        : ""}
                    </span>
                  </div>
                  <p>{submission.packetPreview?.summary ?? "Packet preview is ready to review."}</p>
                  <Link
                    href={`/portal/recruiting/submissions/${submission.id}` as Route}
                    className="table-link"
                  >
                    Open delivery workspace
                  </Link>
                </article>
              ))
            ) : (
              <p>No approved packets are waiting to be delivered.</p>
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Recently sent"
          description="Completed deliveries stay visible with their final mode and recipient summary."
        >
          <div className="list-stack">
            {sentQueue.length > 0 ? (
              sentQueue.slice(0, 5).map((submission) => (
                <article key={submission.id} className="timeline-item">
                  <div className="timeline-meta">
                    <strong>
                      {submission.candidateName} · {submission.jobTitle}
                    </strong>
                    <span>
                      {submission.deliveryMode ?? "manual"} ·{" "}
                      {submission.sentAt ? new Date(submission.sentAt).toLocaleString() : "sent"}
                    </span>
                  </div>
                  <p>{submission.deliverySummary ?? "Submission delivery was completed."}</p>
                </article>
              ))
            ) : (
              <p>No submissions have been sent yet.</p>
            )}
          </div>
        </SectionCard>
      </section>
    </div>
  );
}
