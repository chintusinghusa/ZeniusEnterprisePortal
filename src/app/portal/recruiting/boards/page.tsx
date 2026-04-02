import { AccessDenied } from "@/components/access-denied";
import { SectionCard } from "@/components/cards";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/config/env";
import { getConnectorAdapter } from "@/features/platform/connectors";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { canManageRecruitingBoards } from "@/features/recruiting/permissions";
import {
  getRecruitingBoardActivityFeed,
  getRecruitingBoardInsights,
  getRecruitingDashboardData,
  recruitingBoardProviders
} from "@/features/recruiting/data";
import { getRecruitingSettings } from "@/features/recruiting/settings";

import {
  createRecruitingJobBoardPostingAction,
  publishRecruitingJobBoardsAction
} from "../actions";

export default async function RecruitingBoardsPage() {
  const [userContext, dashboardData, settings] = await Promise.all([
    getPortalUserContext(),
    getRecruitingDashboardData(),
    getRecruitingSettings()
  ]);
  const accessState = await getFeatureGovernanceState(userContext, "recruiting-ats");
  const canWrite =
    hasSupabaseConfig() &&
    hasSupabaseServiceRole() &&
    canManageRecruitingBoards(userContext) &&
    accessState.actionsEnabled;
  const boardAdapter = getConnectorAdapter("job-board-network");
  const boardHealth = boardAdapter ? await boardAdapter.getHealthSummary() : null;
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
        title="Board connector health"
        description="ATS board publishing and future inbound ingestion now sit behind the platform connector boundary."
      >
        <ul>
          <li>Status: {boardHealth?.status ?? "planned"}</li>
          <li>{boardHealth?.summary ?? "Board health is not available yet."}</li>
          <li>Default publishing boards: {settings.defaultBoardProviders.join(", ")}</li>
        </ul>
      </SectionCard>

      <SectionCard
        title="Board intelligence"
        description="Recruiters can review live, expiring, and draft posting counts by provider."
      >
        <div className="insight-grid">
          {boardInsights.map((insight) => (
            <article key={insight.providerKey} className="insight-card">
              <strong>{insight.boardName}</strong>
              <p>Live: {insight.liveCount}</p>
              <p>Expiring soon: {insight.expiringSoonCount}</p>
              <p>Drafts: {insight.draftCount}</p>
            </article>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Publish requisition"
        description="LinkedIn and Dice stay primary while extended boards remain available through the same workflow."
      >
        <form action={publishRecruitingJobBoardsAction} className="stack-form">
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
                  />
                  <span>{provider.name}</span>
                </label>
              ))}
            </div>
          </div>
          <button type="submit" className="button" disabled={!canWrite}>
            {canWrite ? "Publish Job" : "Boards Manage Role + Supabase Service Role Required"}
          </button>
        </form>
      </SectionCard>

      <SectionCard
        title="Manual posting tracking"
        description="Use this for roles where publishing state needs to be tracked even if the provider flow is still manual."
      >
        <form action={createRecruitingJobBoardPostingAction} className="stack-form">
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
            <input name="postingStatus" type="text" placeholder="Draft, Live, Expiring Soon" />
          </label>
          <label className="field">
            <span>Expiry date</span>
            <input name="expiresAt" type="date" />
          </label>
          <button type="submit" className="button" disabled={!canWrite}>
            {canWrite ? "Save Posting" : "Boards Manage Role + Supabase Service Role Required"}
          </button>
        </form>
      </SectionCard>

      <SectionCard
        title="Inbound board activity"
        description="Inbound board events are visible here today and can later be replaced with live adapter-driven feed data."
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
        description="Published rows keep provider key, publish URL, publish time, and expiry visible in one ATS route."
      >
        <table>
          <thead>
            <tr>
              <th>Role</th>
              <th>Board</th>
              <th>Status</th>
              <th>Expires</th>
            </tr>
          </thead>
          <tbody>
            {dashboardData.jobBoardPostings.map((posting) => (
              <tr key={posting.id}>
                <td>{posting.jobTitle}</td>
                <td>{posting.boardName}</td>
                <td>{posting.postingStatus}</td>
                <td>{posting.expiresAt ? new Date(posting.expiresAt).toLocaleDateString() : "Not set"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>
    </div>
  );
}
