import { AccessDenied } from "@/components/access-denied";
import { SectionCard } from "@/components/cards";
import { RecruitingDraftForm } from "@/components/recruiting-draft-form";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/config/env";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { canManageRecruitingBoards } from "@/features/recruiting/permissions";
import {
  getRecruitingBoardActivityFeed,
  getRecruitingBoardAutomationData,
  getRecruitingBoardInsights,
  getRecruitingDashboardData,
  recruitingBoardProviders
} from "@/features/recruiting/data";
import { getRecruitingSettings } from "@/features/recruiting/settings";

import {
  acknowledgeRecruitingBoardWarningsAction,
  createRecruitingJobBoardPostingAction,
  ingestRecruitingBoardApplicantsAction,
  publishRecruitingJobBoardsAction,
  refreshRecruitingBoardStatusAction,
  retryRecruitingBoardSyncRunAction
} from "../actions";

type RecruitingBoardsPageProps = {
  searchParams?: Promise<{
    status?: string;
    message?: string;
  }>;
};

export default async function RecruitingBoardsPage({
  searchParams
}: RecruitingBoardsPageProps) {
  const fallbackSearchParams: NonNullable<RecruitingBoardsPageProps["searchParams"]> =
    Promise.resolve({});
  const [userContext, dashboardData, settings, automationData, resolvedSearchParams] =
    await Promise.all([
      getPortalUserContext(),
      getRecruitingDashboardData(),
      getRecruitingSettings(),
      getRecruitingBoardAutomationData(),
      searchParams ?? fallbackSearchParams
    ]);
  const accessState = await getFeatureGovernanceState(userContext, "recruiting-ats");
  const canWrite =
    hasSupabaseConfig() &&
    hasSupabaseServiceRole() &&
    canManageRecruitingBoards(userContext) &&
    accessState.actionsEnabled;
  const boardInsights = getRecruitingBoardInsights(dashboardData.jobBoardPostings);
  const boardActivityFeed = getRecruitingBoardActivityFeed(dashboardData.boardActivities);

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Recruiting access is limited to recruiting and admin roles"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant recruiting permissions in employee profiles to open ATS board workflows.`}
      />
    );
  }

  return (
    <div className="two-column-grid">
      <SectionCard
        title="Board operations mode"
        description="The boards route now acts as the ATS operator surface for publish, sync, retry, ingestion, and posting-health work."
      >
        <div className={`status-banner ${resolvedSearchParams.status === "error" ? "status-banner-error" : ""}`}>
          <strong>Board runtime:</strong> {dashboardData.source === "supabase" ? "sync-backed" : "demo fallback"}
          <span>
            {resolvedSearchParams.message ??
              "LinkedIn and Dice are automated first. Extended boards remain visible but non-live in this slice."}
          </span>
        </div>
        <ul>
          <li>Default publishing boards: {settings.defaultBoardProviders.join(", ")}</li>
          <li>Open sync issues: {automationData.recentSyncIssues.length}</li>
          <li>Unresolved board alerts: {automationData.unresolvedNotifications.length}</li>
          <li>Queued operations: {automationData.operationSummary.queuedCount}</li>
          <li>Running or retrying operations: {automationData.operationSummary.runningCount}</li>
          <li>Failed operations: {automationData.operationSummary.failedCount}</li>
          <li>Stale postings needing attention: {automationData.operationSummary.staleCount}</li>
          <li>Write actions require boards permissions plus Supabase service-role access.</li>
        </ul>
      </SectionCard>

      <SectionCard
        title="Provider health"
        description="LinkedIn and Dice readiness now reflects provider-specific credentials, sync failures, and unresolved posting warnings."
      >
        <div className="insight-grid">
          {automationData.providerHealth.map((provider) => (
            <article key={provider.providerKey} className="insight-card">
              <strong>{provider.boardName}</strong>
              <p>Status: {provider.status}</p>
              <p>Live postings: {provider.livePostings}</p>
              <p>Queued runs: {provider.queuedRuns}</p>
              <p>Failed runs: {provider.failedRuns}</p>
              <p>{provider.summary}</p>
            </article>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Board intelligence"
        description="Recruiters can review live, expiring, and queued posting counts by provider."
      >
        <div className="insight-grid">
          {boardInsights.map((insight) => (
            <article key={insight.providerKey} className="insight-card">
              <strong>{insight.boardName}</strong>
              <p>Live: {insight.liveCount}</p>
              <p>Attention needed: {insight.expiringSoonCount}</p>
              <p>Queued or draft: {insight.draftCount}</p>
              <p>Published today: {insight.publishedTodayCount}</p>
            </article>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Publish requisition"
        description="Publishing now creates sync-backed board operations rather than only stamping local posting rows."
      >
        <RecruitingDraftForm
          action={publishRecruitingJobBoardsAction}
          draftKey="recruiting:boards:publish"
        >
          <input type="hidden" name="returnTo" value="/portal/recruiting/boards" />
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
          <div className="field">
            <span>Boards</span>
            <div className="checkbox-grid">
              {recruitingBoardProviders.map((provider) => (
                <label key={provider.key} className="checkbox-card">
                  <input
                    type="checkbox"
                    name="providerKeys"
                    value={provider.key}
                    defaultChecked={settings.defaultBoardProviders.includes(provider.key)}
                    disabled={provider.category !== "core"}
                  />
                  <span>
                    {provider.name}
                    {provider.category !== "core" ? " (Catalog only)" : ""}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <button type="submit" className="button" disabled={!canWrite}>
            {canWrite ? "Publish via Board Automation" : "Boards Manage Role + Supabase Service Role Required"}
          </button>
        </RecruitingDraftForm>
      </SectionCard>

      <SectionCard
        title="Sync queue"
        description="Failed, retrying, queued, and running board syncs stay visible so recruiters can recover from provider issues quickly."
      >
        <div className="list-stack">
          {automationData.recentSyncIssues.length > 0 ? (
            automationData.recentSyncIssues.map((issue) => (
              <article key={issue.syncRunId} className="timeline-item">
                <div className="timeline-meta">
                  <strong>
                    {issue.boardName} · {issue.operation.replaceAll("_", " ")} · {issue.status}
                  </strong>
                  <span>
                    {issue.jobTitle ?? "Unknown role"}
                    {issue.nextRetryAt ? ` · next retry ${new Date(issue.nextRetryAt).toLocaleString()}` : ""}
                  </span>
                </div>
                <p>{issue.failureReason ?? "Board sync is in progress or waiting to run."}</p>
                <form action={retryRecruitingBoardSyncRunAction}>
                  <input type="hidden" name="syncRunId" value={issue.syncRunId} />
                  <input type="hidden" name="returnTo" value="/portal/recruiting/boards" />
                  <button
                    type="submit"
                    className="button-secondary"
                    disabled={!canWrite || issue.status.toLowerCase() === "running"}
                  >
                    Retry Sync
                  </button>
                </form>
              </article>
            ))
          ) : (
            <p>No retry-needed or in-flight board syncs are active right now.</p>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="Board alerts"
        description="Board-originated notifications are shared with the platform admin console but kept visible here for recruiters too."
      >
        <div className="list-stack">
          {automationData.unresolvedNotifications.length > 0 ? (
            automationData.unresolvedNotifications.map((notification) => (
              <article key={notification.id} className="timeline-item">
                <div className="timeline-meta">
                  <strong>
                    {notification.severity} · {notification.title}
                  </strong>
                  <span>{notification.sourceKey}</span>
                </div>
                <p>{notification.message}</p>
              </article>
            ))
          ) : (
            <p>No unresolved board automation alerts are active.</p>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="Inbound board activity"
        description="Live board activity, status refreshes, applicant ingestion, and expiry events all converge in one ATS feed."
      >
        <div className="list-stack">
          {boardActivityFeed.length > 0 ? (
            boardActivityFeed.map((activity) => (
              <article key={activity.id} className="timeline-item">
                <div className="timeline-meta">
                  <strong>
                    {activity.boardName}: {activity.headline}
                  </strong>
                  <span>
                    {activity.jobTitle}
                    {activity.candidateName ? ` • ${activity.candidateName}` : ""}
                  </span>
                </div>
                <p>{activity.detail}</p>
              </article>
            ))
          ) : (
            <p>No board activity has been recorded yet.</p>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="Posting ledger"
        description="Each posting row now tracks provider state, sync history, warnings, and operator actions."
      >
        <table>
          <thead>
            <tr>
              <th>Role</th>
              <th>Board</th>
              <th>Status</th>
              <th>Warnings</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {dashboardData.jobBoardPostings.map((posting) => (
              <tr key={posting.id}>
                <td>{posting.jobTitle}</td>
                <td>{posting.boardName}</td>
                <td>
                  {posting.postingStatus}
                  {posting.lastSyncedAt ? ` • synced ${new Date(posting.lastSyncedAt).toLocaleDateString()}` : ""}
                </td>
                <td>
                  {posting.warningFlags.length > 0
                    ? posting.warningFlags.join(", ")
                    : posting.expiresAt
                      ? `Expires ${new Date(posting.expiresAt).toLocaleDateString()}`
                      : "None"}
                </td>
                <td>
                  <div className="button-row">
                    <form action={refreshRecruitingBoardStatusAction}>
                      <input type="hidden" name="requisitionId" value={posting.requisitionId} />
                      <input type="hidden" name="providerKey" value={posting.providerKey} />
                      <input type="hidden" name="returnTo" value="/portal/recruiting/boards" />
                      <button type="submit" className="button-secondary" disabled={!canWrite}>
                        Refresh
                      </button>
                    </form>
                    <form action={ingestRecruitingBoardApplicantsAction}>
                      <input type="hidden" name="requisitionId" value={posting.requisitionId} />
                      <input type="hidden" name="providerKey" value={posting.providerKey} />
                      <input type="hidden" name="returnTo" value="/portal/recruiting/boards" />
                      <button type="submit" className="button-secondary" disabled={!canWrite}>
                        Ingest Applicants
                      </button>
                    </form>
                    <form action={acknowledgeRecruitingBoardWarningsAction}>
                      <input type="hidden" name="requisitionId" value={posting.requisitionId} />
                      <input type="hidden" name="providerKey" value={posting.providerKey} />
                      <input type="hidden" name="returnTo" value="/portal/recruiting/boards" />
                      <button
                        type="submit"
                        className="button-secondary"
                        disabled={!canWrite || posting.warningFlags.length === 0}
                      >
                        Acknowledge
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>

      <SectionCard
        title="Manual posting tracking"
        description="Manual tracking remains available for edge cases, but automated publish and sync should be the default path."
      >
        <RecruitingDraftForm
          action={createRecruitingJobBoardPostingAction}
          draftKey="recruiting:boards:manual-posting"
        >
          <input type="hidden" name="returnTo" value="/portal/recruiting/boards" />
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
            <span>Board name</span>
            <input name="boardName" type="text" placeholder="LinkedIn" />
          </label>
          <label className="field">
            <span>Provider key</span>
            <input name="providerKey" type="text" placeholder="linkedin" />
          </label>
          <label className="field">
            <span>Posting status</span>
            <input name="postingStatus" type="text" placeholder="Draft, Live, Expired" />
          </label>
          <label className="field">
            <span>Expiry date</span>
            <input name="expiresAt" type="date" />
          </label>
          <button type="submit" className="button" disabled={!canWrite}>
            {canWrite ? "Save Manual Posting" : "Boards Manage Role + Supabase Service Role Required"}
          </button>
        </RecruitingDraftForm>
      </SectionCard>
    </div>
  );
}
