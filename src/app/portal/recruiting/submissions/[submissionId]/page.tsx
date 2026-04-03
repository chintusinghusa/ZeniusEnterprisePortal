import { notFound } from "next/navigation";

import { AccessDenied } from "@/components/access-denied";
import { MetricCard, SectionCard } from "@/components/cards";
import { RecruitingDraftForm } from "@/components/recruiting-draft-form";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/config/env";
import { getConnectorAdapter } from "@/features/platform/connectors";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { canManageRecruitingSubmissions } from "@/features/recruiting/permissions";
import { getRecruitingSubmissionDetail } from "@/features/recruiting/data";
import { getRecruitingSettings } from "@/features/recruiting/settings";

import {
  approveRecruitingSubmissionAction,
  deliverRecruitingSubmissionAction,
  requestRecruitingSubmissionApprovalAction,
  retryRecruitingSubmissionDeliveryAction,
  returnRecruitingSubmissionAction,
  updateRecruitingSubmissionAction
} from "../../actions";

type SubmissionDetailPageProps = {
  params: Promise<{
    submissionId: string;
  }>;
  searchParams?: Promise<{
    status?: string;
    message?: string;
  }>;
};

const fallbackSubmissionSearchParams: NonNullable<SubmissionDetailPageProps["searchParams"]> =
  Promise.resolve({});

export default async function SubmissionDetailPage({
  params,
  searchParams
}: SubmissionDetailPageProps) {
  const [{ submissionId }, userContext, settings, graphReadiness, resolvedSearchParams] =
    await Promise.all([
      params,
      getPortalUserContext(),
      getRecruitingSettings(),
      getConnectorAdapter("microsoft-graph")?.getReadiness(),
      searchParams ?? fallbackSubmissionSearchParams
    ]);
  const accessState = await getFeatureGovernanceState(userContext, "recruiting-ats");

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Recruiting access is limited to recruiting and admin roles"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant recruiting permissions in employee profiles to open ATS submission workflows.`}
      />
    );
  }

  const detail = await getRecruitingSubmissionDetail(submissionId);

  if (!detail) {
    notFound();
  }

  const canWrite =
    hasSupabaseConfig() &&
    hasSupabaseServiceRole() &&
    canManageRecruitingSubmissions(userContext) &&
    accessState.actionsEnabled;

  return (
    <div>
      <section className="metrics-grid">
        <MetricCard
          label="Workflow"
          value={detail.submission.workflowStatus.replaceAll("_", " ")}
          detail="Submission state across draft, approval, and delivery."
        />
        <MetricCard
          label="Approver"
          value={detail.submission.approverName ?? "Pending"}
          detail="Manager review ownership for this packet."
        />
        <MetricCard
          label="Delivery"
          value={detail.submission.deliveryMode ?? "Pending"}
          detail="Manual/export fallback or Microsoft Graph send."
        />
        <MetricCard
          label="Graph"
          value={graphReadiness?.ready ? "Ready" : "Fallback"}
          detail={graphReadiness?.summary ?? "Graph send is not configured."}
        />
      </section>

      <section className="two-column-grid">
        <SectionCard
          title="Delivery workspace"
          description="Review the full packet, move it through approval, and complete manual or Graph delivery from one place."
        >
          <div className={`status-banner ${resolvedSearchParams.status === "error" ? "status-banner-error" : ""}`}>
            <strong>{detail.submission.candidateName}</strong>
            <span>
              {resolvedSearchParams.message ??
                detail.submission.deliverySummary ??
                "Use this workspace to refine the packet, collect approval, and complete delivery."}
            </span>
          </div>
          <ul>
            <li>Role: {detail.submission.jobTitle}</li>
            <li>Current workflow: {detail.submission.workflowStatus.replaceAll("_", " ")}</li>
            <li>Submitted to: {detail.submission.submittedTo ?? "Not set"}</li>
            <li>Delivery recipients: {(detail.submission.deliveryRecipients ?? []).join(", ") || "Not set"}</li>
            <li>Redactions: {detail.submission.redactedFields.join(", ") || "None"}</li>
          </ul>
        </SectionCard>

        <SectionCard
          title="Packet preview"
          description="The client-facing packet is generated from ATS template, preset, and recruiter inputs."
        >
          {detail.submission.packetPreview ? (
            <div className="list-stack">
              <article className="timeline-item">
                <div className="timeline-meta">
                  <strong>{detail.submission.packetPreview.title}</strong>
                  <span>{detail.submission.packetPreview.recipientLabel}</span>
                </div>
                <p>{detail.submission.packetPreview.summary}</p>
              </article>
              {detail.submission.packetPreview.sections.map((section) => (
                <article key={section.heading} className="timeline-item">
                  <div className="timeline-meta">
                    <strong>{section.heading}</strong>
                  </div>
                  <p>{section.content}</p>
                </article>
              ))}
            </div>
          ) : (
            <p>Packet preview is not available yet.</p>
          )}
          <p>
            <a
              href={`/api/recruiting/submissions/${detail.submission.id}/export`}
              className="button-secondary"
            >
              Export Packet
            </a>
          </p>
        </SectionCard>

        <SectionCard
          title="Edit draft"
          description="Recruiters can refine packet content, recipients, template choice, and redaction rules before approval."
        >
          <RecruitingDraftForm
            action={updateRecruitingSubmissionAction}
            draftKey={`recruiting:submissions:edit:${detail.submission.id}`}
          >
            <input type="hidden" name="submissionId" value={detail.submission.id} />
            <input type="hidden" name="applicationId" value={detail.submission.applicationId} />
            <input type="hidden" name="returnTo" value={`/portal/recruiting/submissions/${detail.submission.id}`} />
            <label className="field">
              <span>Submitted to</span>
              <input name="submittedTo" type="text" defaultValue={detail.submission.submittedTo ?? ""} />
            </label>
            <label className="field">
              <span>Delivery recipients</span>
              <input
                name="deliveryRecipients"
                type="text"
                defaultValue={(detail.submission.deliveryRecipients ?? []).join(", ")}
              />
            </label>
            <label className="field">
              <span>Template</span>
              <select name="templateName" defaultValue={detail.submission.templateName ?? settings.submissionTemplates[0]?.name ?? ""}>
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
              <span>Workflow state</span>
              <select name="status" defaultValue={detail.submission.workflowStatus}>
                <option value="draft">Draft</option>
                <option value="in_review">In Review</option>
                <option value="approved">Approved</option>
                <option value="returned">Returned</option>
              </select>
            </label>
            <label className="field">
              <span>Summary override</span>
              <textarea
                name="summaryOverride"
                rows={4}
                defaultValue={detail.submission.packetPreview?.summary ?? ""}
              />
            </label>
            <label className="field">
              <span>Recruiter notes</span>
              <textarea
                name="recruiterNotes"
                rows={4}
                defaultValue={detail.submission.packetPreview?.recruiterNotes ?? ""}
              />
            </label>
            <label className="field">
              <span>Additional redacted fields</span>
              <input
                name="redactedFields"
                type="text"
                defaultValue={detail.submission.redactedFields.join(", ")}
              />
            </label>
            <button type="submit" className="button" disabled={!canWrite}>
              {canWrite ? "Save Submission Changes" : "Submission permissions required"}
            </button>
          </RecruitingDraftForm>
        </SectionCard>

        <SectionCard
          title="Approval controls"
          description="Managers can approve or return a packet after reviewing the generated preview and redactions."
        >
          <form action={requestRecruitingSubmissionApprovalAction} className="stack-form">
            <input type="hidden" name="submissionId" value={detail.submission.id} />
            <input type="hidden" name="returnTo" value={`/portal/recruiting/submissions/${detail.submission.id}`} />
            <button
              type="submit"
              className="button-secondary"
              disabled={!canWrite || detail.submission.workflowStatus === "in_review"}
            >
              Request Approval
            </button>
          </form>
          <form action={approveRecruitingSubmissionAction} className="stack-form">
            <input type="hidden" name="submissionId" value={detail.submission.id} />
            <input type="hidden" name="returnTo" value={`/portal/recruiting/submissions/${detail.submission.id}`} />
            <label className="field">
              <span>Approval notes</span>
              <textarea
                name="approvalNotes"
                rows={3}
                defaultValue={detail.submission.approvalNotes ?? ""}
              />
            </label>
            <button
              type="submit"
              className="button"
              disabled={!canWrite || detail.submission.workflowStatus === "sent"}
            >
              Approve Submission
            </button>
          </form>
          <form action={returnRecruitingSubmissionAction} className="stack-form">
            <input type="hidden" name="submissionId" value={detail.submission.id} />
            <input type="hidden" name="returnTo" value={`/portal/recruiting/submissions/${detail.submission.id}`} />
            <label className="field">
              <span>Return reason</span>
              <textarea
                name="returnReason"
                rows={3}
                defaultValue={detail.submission.returnReason ?? ""}
              />
            </label>
            <button type="submit" className="button-secondary" disabled={!canWrite}>
              Return for Revision
            </button>
          </form>
        </SectionCard>

        <SectionCard
          title="Delivery controls"
          description="Approved packets can be finalized manually or delivered through Microsoft Graph."
        >
          <form action={deliverRecruitingSubmissionAction} className="stack-form">
            <input type="hidden" name="submissionId" value={detail.submission.id} />
            <input type="hidden" name="deliveryMode" value="manual" />
            <input type="hidden" name="returnTo" value={`/portal/recruiting/submissions/${detail.submission.id}`} />
            <label className="field">
              <span>Delivery recipients</span>
              <input
                name="deliveryRecipients"
                type="text"
                defaultValue={(detail.submission.deliveryRecipients ?? []).join(", ")}
              />
            </label>
            <button
              type="submit"
              className="button-secondary"
              disabled={!canWrite || detail.submission.workflowStatus !== "approved"}
            >
              Mark Manual / Export Delivery
            </button>
          </form>
          <form action={deliverRecruitingSubmissionAction} className="stack-form">
            <input type="hidden" name="submissionId" value={detail.submission.id} />
            <input type="hidden" name="deliveryMode" value="graph" />
            <input type="hidden" name="returnTo" value={`/portal/recruiting/submissions/${detail.submission.id}`} />
            <label className="field">
              <span>Graph recipients</span>
              <input
                name="deliveryRecipients"
                type="text"
                defaultValue={(detail.submission.deliveryRecipients ?? []).join(", ")}
              />
            </label>
            <button
              type="submit"
              className="button"
              disabled={
                !canWrite || !graphReadiness?.ready || detail.submission.workflowStatus !== "approved"
              }
            >
              Send via Microsoft Graph
            </button>
          </form>
          {detail.submission.deliveryError ? (
            <div className="list-stack">
              <p>{detail.submission.deliveryError}</p>
              <form action={retryRecruitingSubmissionDeliveryAction} className="stack-form">
                <input type="hidden" name="submissionId" value={detail.submission.id} />
                <input type="hidden" name="returnTo" value={`/portal/recruiting/submissions/${detail.submission.id}`} />
                <button
                  type="submit"
                  className="button-secondary"
                  disabled={!canWrite || detail.submission.workflowStatus !== "approved"}
                >
                  Retry Graph Delivery
                </button>
              </form>
            </div>
          ) : null}
        </SectionCard>

        <SectionCard
          title="Delivery history"
          description="Submission state changes stay visible in the ATS activity timeline for recruiter and manager handoffs."
        >
          <div className="list-stack">
            {detail.relatedActivity.length > 0 ? (
              detail.relatedActivity.map((event) => (
                <article key={event.id} className="timeline-item">
                  <div className="timeline-meta">
                    <strong>{event.headline}</strong>
                    <span>{new Date(event.createdAt).toLocaleString()}</span>
                  </div>
                  <p>{event.detail}</p>
                </article>
              ))
            ) : (
              <p>No submission activity has been recorded yet.</p>
            )}
          </div>
        </SectionCard>
      </section>
    </div>
  );
}
