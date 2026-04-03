import { AccessDenied } from "@/components/access-denied";
import { SectionCard } from "@/components/cards";
import { getEmailCalendarHealthSummary } from "@/features/email-calendar/data";
import {
  connectorRegistry,
  featureRegistry,
  getConnectorsForFeature
} from "@/features/registry";
import { getPlatformAdminDashboardData } from "@/features/platform/data";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { getRecruitingHealthSummary } from "@/features/recruiting/admin";

export default async function IntegrationsPage() {
  const [userContext, dashboard, recruitingHealth, emailCalendarHealth] = await Promise.all([
    getPortalUserContext(),
    getPlatformAdminDashboardData(),
    getRecruitingHealthSummary(),
    getEmailCalendarHealthSummary()
  ]);
  const accessState = await getFeatureGovernanceState(userContext, "integration-hub");

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Integration access is limited to managers and admins"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant integration access in employee profiles to open this module.`}
      />
    );
  }

  return (
    <div className="two-column-grid">
      <SectionCard
        title="Integration strategy"
        description="The integration hub now acts as the platform control plane for reusable connector contracts."
      >
        <ul>
          <li>Define each provider behind a typed connector boundary with auth and sync metadata</li>
          <li>Centralize credentials and secrets in Vercel and Supabase</li>
          <li>Keep module workflows separate from connector normalization and sync concerns</li>
          <li>Track sync health, retries, and audit trails in shared platform tables</li>
          <li>RBAC currently resolves you as {roleLabels[userContext.role]}</li>
        </ul>
      </SectionCard>
      <SectionCard
        title="Connector registry"
        description="Each connector now has one platform definition covering auth model, sync modes, health, and owning features."
      >
        <ul>
          {connectorRegistry.map((connector) => (
            <li key={connector.key}>
              {connector.name}: {connector.authModel}, {connector.syncModes.join(", ")}, {connector.health}
            </li>
          ))}
        </ul>
      </SectionCard>

      <SectionCard
        title="Feature dependencies"
        description="Business modules declare connector dependencies so new capabilities can be plugged in without rewriting the shell."
      >
        <ul>
          {featureRegistry
            .filter((feature) => feature.id !== "portal-overview")
            .map((feature) => {
              const connectors = getConnectorsForFeature(feature.id);

              return (
                <li key={feature.id}>
                  {feature.name}: {connectors.length > 0 ? connectors.map((connector) => connector.name).join(", ") : "No connectors required"}
                </li>
              );
            })}
        </ul>
      </SectionCard>

      <SectionCard
        title="Runtime alerts"
        description="Operator-facing notifications for degraded connectors, failed syncs, and environment issues."
      >
        <ul>
          {dashboard.notifications.length > 0 ? (
            dashboard.notifications.slice(0, 8).map((notification) => (
              <li key={notification.id}>
                {notification.severity}: {notification.title} ({notification.sourceType})
              </li>
            ))
          ) : (
            <li>No runtime alerts are active right now.</li>
          )}
        </ul>
      </SectionCard>

      <SectionCard
        title="Microsoft 365 posture"
        description="Email & Calendar now uses the shared Graph connector and reports session-level readiness here too."
      >
        <ul>
          <li>Graph session status: {emailCalendarHealth.status}</li>
          <li>{emailCalendarHealth.summary}</li>
          <li>Workspace ready: {emailCalendarHealth.ready ? "Yes" : "No"}</li>
          <li>Inbox items loaded: {emailCalendarHealth.mailCount}</li>
          <li>Upcoming agenda items: {emailCalendarHealth.eventCount}</li>
          <li>
            Missing prerequisites: {emailCalendarHealth.missing.length > 0 ? emailCalendarHealth.missing.join(", ") : "None"}
          </li>
        </ul>
      </SectionCard>

      <SectionCard
        title="ATS integration posture"
        description="The revised ATS now reports module-specific health back into the shared integration surface."
      >
        <ul>
          <li>Board connector: {recruitingHealth.boardConnectorStatus}</li>
          <li>{recruitingHealth.boardConnectorSummary}</li>
          <li>Import/export ready: {recruitingHealth.importExportReady ? "Yes" : "No"}</li>
          <li>Settings configured: {recruitingHealth.settingsConfigured ? "Yes" : "No"}</li>
          <li>Stale board postings: {recruitingHealth.stalePostingCount}</li>
          <li>Open board issues: {recruitingHealth.unresolvedBoardIssueCount}</li>
          <li>Queued ATS operations: {recruitingHealth.queuedOperationCount}</li>
          <li>Failed ATS operations: {recruitingHealth.failedOperationCount}</li>
          <li>Import issues: {recruitingHealth.unresolvedImportIssueCount}</li>
          <li>Submission approvals pending: {recruitingHealth.approvalsPendingCount}</li>
          <li>Submission send failures: {recruitingHealth.sendFailuresCount}</li>
          <li>Graph delivery ready: {recruitingHealth.graphDeliveryReady ? "Yes" : "No"}</li>
          <li>Draft persistence available: {recruitingHealth.draftPersistenceAvailable ? "Yes" : "No"}</li>
          <li>Session configured: {recruitingHealth.sessionConfigured ? "Yes" : "No"}</li>
        </ul>
      </SectionCard>
    </div>
  );
}
