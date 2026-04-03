import { AccessDenied } from "@/components/access-denied";
import { MetricCard, SectionCard } from "@/components/cards";
import { getEmailCalendarHealthSummary } from "@/features/email-calendar/data";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { getPlatformAdminDashboardData } from "@/features/platform/data";
import { getRecruitingHealthSummary } from "@/features/recruiting/admin";

import {
  createSyncRunActionAction,
  saveFeatureRuntimeStateAction,
  saveIntegrationConnectionAction,
  savePlatformHealthSnapshotAction,
  savePlatformSettingAction,
  updateRemoteEnvironmentVariableAction,
  updateManagedEnvironmentVariableAction
} from "./actions";

type AdminConsolePageProps = {
  searchParams?: Promise<{
    status?: string;
    message?: string;
  }>;
};

function formatJsonValue(value: unknown) {
  if (typeof value === "string") {
    return value;
  }

  return JSON.stringify(value);
}

export default async function AdminConsolePage({ searchParams }: AdminConsolePageProps) {
  const fallbackSearchParams: NonNullable<AdminConsolePageProps["searchParams"]> =
    Promise.resolve({});
  const [userContext, dashboard, recruitingHealth, emailCalendarHealth, resolvedSearchParams] = await Promise.all([
    getPortalUserContext(),
    getPlatformAdminDashboardData(),
    getRecruitingHealthSummary(),
    getEmailCalendarHealthSummary(),
    searchParams ?? fallbackSearchParams
  ]);
  const accessState = await getFeatureGovernanceState(userContext, "admin-console");

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Admin Console access is limited to platform admins"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant admin permissions in employee profiles to open the control plane.`}
      />
    );
  }

  const { status, message } = resolvedSearchParams;
  const degradedItems = dashboard.healthItems.filter(
    (item) => item.status === "degraded" || item.status === "setup_required"
  ).length;
  const activeEnvCount = dashboard.managedEnvironmentVariables.filter(
    (variable) => variable.status === "active"
  ).length;

  return (
    <div>
      <section className="metrics-grid">
        <MetricCard
          label="Platform items"
          value={String(dashboard.features.length)}
          detail="Registry-defined features governed from one control plane."
        />
        <MetricCard
          label="Connectors"
          value={String(dashboard.connectors.length)}
          detail="Reusable provider adapters and platform dependencies."
        />
        <MetricCard
          label="Health alerts"
          value={String(degradedItems)}
          detail="Features, connectors, or environment items needing attention."
        />
        <MetricCard
          label="Env ready"
          value={`${activeEnvCount}/${dashboard.managedEnvironmentVariables.length}`}
          detail="Tracked environment values currently active in the runtime."
        />
        <MetricCard
          label="Settings"
          value={String(dashboard.settings.length)}
          detail="Runtime platform settings stored in Supabase."
        />
        <MetricCard
          label="Audit events"
          value={String(dashboard.auditLogs.length)}
          detail="Recent platform admin actions recorded for traceability."
        />
      </section>

      <section className="two-column-grid">
        <SectionCard
          title="Admin mode"
          description="The control plane combines code-defined platform metadata with runtime operational state."
        >
          <div className={`status-banner ${status === "error" ? "status-banner-error" : ""}`}>
            <strong>Data source:</strong> {dashboard.source === "supabase" ? "Supabase + runtime env" : "local development"}
            <span>
              {message ??
                "Secret values are never echoed back here. Local environment updates write to .env.local and require an app restart."}
            </span>
          </div>
          <ul>
            <li>RBAC currently resolves you as {roleLabels[userContext.role]}</li>
            <li>Platform health merges feature metadata, connector state, and environment readiness</li>
            <li>Platform settings persist to Supabase when service-role access is configured</li>
            <li>Local environment edits are supported only for tracked development variables</li>
            <li>Rollout {accessState.rolloutState}, provisioning {accessState.provisioningState}</li>
          </ul>
          <form action={savePlatformHealthSnapshotAction}>
            <button type="submit" className="button">
              Persist Health Snapshot
            </button>
          </form>
        </SectionCard>

        <SectionCard
          title="Operator alerts"
          description="Notifications raised by failed syncs, degraded health, and environment/config issues."
        >
          <div className="list-stack">
            {dashboard.notifications.length > 0 ? (
              dashboard.notifications.map((notification) => (
                <article key={notification.id} className="timeline-item">
                  <div className="timeline-meta">
                    <strong>
                      {notification.severity} · {notification.title}
                    </strong>
                    <span>
                      {notification.sourceType} · {notification.sourceKey}
                      {notification.acknowledgedAt ? ` · acknowledged ${notification.acknowledgedAt}` : ""}
                    </span>
                  </div>
                  <p>{notification.message}</p>
                </article>
              ))
            ) : (
              <p>No platform notifications are active right now.</p>
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Platform health"
          description="A unified health view across the portal, connectors, and environment readiness."
        >
          <div className="list-stack">
            {dashboard.healthItems.map((item) => (
              <article key={item.key} className="timeline-item">
                <div className="timeline-meta">
                  <strong>
                    {item.label} · {item.status}
                  </strong>
                  <span>{item.category}</span>
                </div>
                <p>{item.summary}</p>
              </article>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Feature inventory"
          description="Feature contracts remain code-defined, but runtime health and provisioning are visible from the admin surface."
        >
          <table>
            <thead>
              <tr>
                <th>Feature</th>
                <th>Kind</th>
                <th>Status</th>
                <th>Provisioning</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.features.map((feature) => (
                <tr key={feature.id}>
                  <td>{feature.name}</td>
                  <td>{feature.kind}</td>
                  <td>{feature.operations.health}</td>
                  <td>{feature.operations.provisioningState}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </SectionCard>

        <SectionCard
          title="Microsoft 365 health"
          description="Email & Calendar now reports live delegated Graph readiness back into the platform control plane."
        >
          <ul>
            <li>Graph session status: {emailCalendarHealth.status}</li>
            <li>{emailCalendarHealth.summary}</li>
            <li>Workspace ready: {emailCalendarHealth.ready ? "Yes" : "No"}</li>
            <li>Recent inbox items loaded: {emailCalendarHealth.mailCount}</li>
            <li>Unread items: {emailCalendarHealth.unreadCount}</li>
            <li>Upcoming agenda items: {emailCalendarHealth.eventCount}</li>
            <li>
              Missing prerequisites: {emailCalendarHealth.missing.length > 0 ? emailCalendarHealth.missing.join(", ") : "None"}
            </li>
          </ul>
        </SectionCard>

        <SectionCard
          title="ATS health"
          description="Recruiting now reports feature-specific operational posture back into the platform control plane."
        >
          <ul>
            <li>Board connector: {recruitingHealth.boardConnectorStatus}</li>
            <li>{recruitingHealth.boardConnectorSummary}</li>
            <li>ATS settings configured: {recruitingHealth.settingsConfigured ? "Yes" : "No"}</li>
            <li>Import/export ready: {recruitingHealth.importExportReady ? "Yes" : "No"}</li>
            <li>Stale postings: {recruitingHealth.stalePostingCount}</li>
            <li>Open board issues: {recruitingHealth.unresolvedBoardIssueCount}</li>
            <li>Draft submissions: {recruitingHealth.draftSubmissionCount}</li>
            <li>Approvals pending: {recruitingHealth.approvalsPendingCount}</li>
            <li>Send failures: {recruitingHealth.sendFailuresCount}</li>
            <li>Queued ATS operations: {recruitingHealth.queuedOperationCount}</li>
            <li>Failed ATS operations: {recruitingHealth.failedOperationCount}</li>
            <li>Import issues: {recruitingHealth.unresolvedImportIssueCount}</li>
            <li>Provider backlog: {recruitingHealth.providerBacklogCount}</li>
            <li>Graph delivery ready: {recruitingHealth.graphDeliveryReady ? "Yes" : "No"}</li>
            <li>Draft persistence available: {recruitingHealth.draftPersistenceAvailable ? "Yes" : "No"}</li>
            <li>Session configured: {recruitingHealth.sessionConfigured ? "Yes" : "No"}</li>
            <li>Recovery enabled: {recruitingHealth.recoveryEnabled ? "Yes" : "No"}</li>
          </ul>
        </SectionCard>

        <SectionCard
          title="Feature rollout controls"
          description="Persist runtime rollout and provisioning overrides without changing the code-defined registry."
        >
          <form action={saveFeatureRuntimeStateAction} className="stack-form">
            <label className="field">
              <span>Feature</span>
              <select name="featureId" defaultValue="admin-console">
                {dashboard.features.map((feature) => (
                  <option key={feature.id} value={feature.id}>
                    {feature.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="detail-grid">
              <label className="field">
                <span>Rollout state</span>
                <select name="rolloutState" defaultValue="enabled">
                  <option value="enabled">Enabled</option>
                  <option value="limited">Limited</option>
                  <option value="disabled">Disabled</option>
                </select>
              </label>
              <label className="field">
                <span>Provisioning override</span>
                <select name="provisioningOverride" defaultValue="">
                  <option value="">No override</option>
                  <option value="ready">Ready</option>
                  <option value="setup_required">Setup Required</option>
                  <option value="in_progress">In Progress</option>
                </select>
              </label>
            </div>
            <label className="field">
              <span>Notes</span>
              <textarea name="notes" rows={3} placeholder="Optional rollout or provisioning note" />
            </label>
            <button type="submit" className="button">
              Save Runtime State
            </button>
          </form>

          <table>
            <thead>
              <tr>
                <th>Feature</th>
                <th>Rollout</th>
                <th>Provisioning</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.featureRuntimeStates.length > 0 ? (
                dashboard.featureRuntimeStates.map((state) => (
                  <tr key={state.id}>
                    <td>{state.featureId}</td>
                    <td>{state.rolloutState}</td>
                    <td>{state.provisioningOverride ?? "None"}</td>
                    <td>{state.updatedAt ?? "Not set"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>No runtime feature overrides stored yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </SectionCard>

        <SectionCard
          title="Connector operations"
          description="Registered platform connectors and their live connection records."
        >
          <form action={saveIntegrationConnectionAction} className="stack-form">
            <div className="detail-grid">
              <label className="field">
                <span>Provider key</span>
                <select name="providerKey" defaultValue="microsoft-graph">
                  {dashboard.connectors.map((connector) => (
                    <option key={connector.key} value={connector.key}>
                      {connector.key}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Display name</span>
                <input name="displayName" type="text" placeholder="Microsoft Graph Production" />
              </label>
              <label className="field">
                <span>Status</span>
                <select name="status" defaultValue="planned">
                  <option value="planned">Planned</option>
                  <option value="ready">Ready</option>
                  <option value="queued">Queued</option>
                  <option value="retrying">Retrying</option>
                  <option value="acknowledged">Acknowledged</option>
                  <option value="error">Error</option>
                </select>
              </label>
            </div>
            <label className="field">
              <span>Config JSON</span>
              <textarea
                name="config"
                rows={3}
                placeholder='{"environment":"preview","owner":"platform"}'
              />
            </label>
            <button type="submit" className="button">
              Save Connection
            </button>
          </form>

          <table>
            <thead>
              <tr>
                <th>Connector</th>
                <th>Auth</th>
                <th>Health</th>
                <th>Runtime connection</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.connectors.map((connector) => {
                const runtimeConnection = dashboard.integrationConnections.find(
                  (connection) => connection.providerKey === connector.key
                );

                return (
                  <tr key={connector.key}>
                    <td>{connector.name}</td>
                    <td>{connector.authModel}</td>
                    <td>{connector.health}</td>
                    <td>{runtimeConnection?.status ?? "No record yet"}</td>
                    <td>
                      {runtimeConnection ? (
                        <div className="inline-actions">
                          <form action={createSyncRunActionAction}>
                            <input type="hidden" name="connectionId" value={runtimeConnection.id} />
                            <input type="hidden" name="action" value="run_now" />
                            <button type="submit" className="button-secondary">
                              Run Now
                            </button>
                          </form>
                          <form action={createSyncRunActionAction}>
                            <input type="hidden" name="connectionId" value={runtimeConnection.id} />
                            <input type="hidden" name="action" value="retry" />
                            <button type="submit" className="button-secondary">
                              Retry
                            </button>
                          </form>
                          <form action={createSyncRunActionAction}>
                            <input type="hidden" name="connectionId" value={runtimeConnection.id} />
                            <input type="hidden" name="action" value="acknowledge" />
                            <button type="submit" className="button-secondary">
                              Acknowledge
                            </button>
                          </form>
                        </div>
                      ) : (
                        "Create connection first"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </SectionCard>

        <SectionCard
          title="Recent sync runs"
          description="Operational visibility into connector activity from the shared sync run table."
        >
          <table>
            <thead>
              <tr>
                <th>Connection</th>
                <th>Status</th>
                <th>Started</th>
                <th>Completed</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.syncRuns.length > 0 ? (
                dashboard.syncRuns.map((run) => (
                  <tr key={run.id}>
                    <td>{run.connectionId}</td>
                    <td>{run.status}</td>
                    <td>{run.startedAt ?? "Not set"}</td>
                    <td>{run.completedAt ?? "Not set"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>No sync runs recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </SectionCard>

        <SectionCard
          title="Platform settings"
          description="Non-secret operational settings can be updated here and persisted to Supabase."
        >
          <form action={savePlatformSettingAction} className="stack-form">
            <label className="field">
              <span>Setting key</span>
              <input name="key" type="text" placeholder="feature.rollout.recruiting" />
            </label>
            <label className="field">
              <span>Value</span>
              <textarea
                name="value"
                rows={4}
                placeholder='true, "enabled", {"intervalMinutes":30}'
              />
            </label>
            <div className="detail-grid">
              <label className="field">
                <span>Scope</span>
                <input name="scope" type="text" defaultValue="global" />
              </label>
              <label className="field">
                <span>Description</span>
                <input
                  name="description"
                  type="text"
                  placeholder="Optional operational note"
                />
              </label>
            </div>
            <button type="submit" className="button">
              Save Setting
            </button>
          </form>

          <table>
            <thead>
              <tr>
                <th>Key</th>
                <th>Scope</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.settings.length > 0 ? (
                dashboard.settings.map((setting) => (
                  <tr key={setting.id}>
                    <td>{setting.key}</td>
                    <td>{setting.scope}</td>
                    <td>{formatJsonValue(setting.valueJson)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3}>No platform settings stored yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </SectionCard>

        <SectionCard
          title="Persisted health snapshots"
          description="Stored health records make platform state auditable and support future alerting or historical analysis."
        >
          <table>
            <thead>
              <tr>
                <th>Subject</th>
                <th>Status</th>
                <th>Summary</th>
                <th>Checked</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.healthSnapshots.length > 0 ? (
                dashboard.healthSnapshots.map((snapshot) => (
                  <tr key={snapshot.id}>
                    <td>
                      {snapshot.subjectType}: {snapshot.subjectKey}
                    </td>
                    <td>{snapshot.status}</td>
                    <td>{snapshot.summary}</td>
                    <td>{snapshot.checkedAt ?? "Not set"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>No health snapshots persisted yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </SectionCard>

        <SectionCard
          title="Environment management"
          description="Tracked local environment values can be written to .env.local. Secret values are write-only and require restart to become active."
        >
          <div className="list-stack">
            {dashboard.environmentProviders.map((provider) => (
              <article key={provider.provider} className="timeline-item">
                <div className="timeline-meta">
                  <strong>
                    {provider.label} · {provider.status}
                  </strong>
                  <span>
                    Read: {provider.supportsRead ? "yes" : "no"} • Write: {provider.supportsWrite ? "yes" : "no"}
                  </span>
                </div>
                <p>{provider.summary}</p>
              </article>
            ))}
          </div>
          <div className="list-stack">
            {dashboard.managedEnvironmentVariables.map((variable) => (
              <article key={variable.key} className="timeline-item">
                <div className="timeline-meta">
                  <strong>
                    {variable.label} · {variable.status}
                  </strong>
                  <span>
                    {variable.key} · {variable.provider} · {variable.kind}
                  </span>
                </div>
                <p>{variable.description}</p>
                <p>Used for: {variable.requiredFor.join(", ")}</p>
                <form action={updateManagedEnvironmentVariableAction} className="stack-form compact-form">
                  <input type="hidden" name="key" value={variable.key} />
                  <label className="field">
                    <span>{variable.kind === "secret" ? "New secret value" : "New value"}</span>
                    <input
                      name="value"
                      type={variable.kind === "secret" ? "password" : "text"}
                      placeholder={
                        variable.editable
                          ? "Enter a new value or leave blank to remove"
                          : "Managed by a future provider adapter"
                      }
                      disabled={!variable.editable}
                    />
                  </label>
                  <button type="submit" className="button" disabled={!variable.editable}>
                    {variable.editable ? "Update Variable" : "Vercel Adapter Planned"}
                  </button>
                </form>
              </article>
            ))}
          </div>
          <form action={updateRemoteEnvironmentVariableAction} className="stack-form">
            <div className="detail-grid">
              <label className="field">
                <span>Remote key</span>
                <input name="key" type="text" placeholder="NEXTAUTH_SECRET" />
              </label>
              <label className="field">
                <span>Environment</span>
                <select name="environment" defaultValue="preview">
                  <option value="preview">Preview</option>
                  <option value="production">Production</option>
                  <option value="development">Development</option>
                </select>
              </label>
              <label className="field">
                <span>Kind</span>
                <select name="kind" defaultValue="secret">
                  <option value="secret">Secret</option>
                  <option value="plain">Plain</option>
                </select>
              </label>
            </div>
            <label className="field">
              <span>Remote value</span>
              <input name="value" type="password" placeholder="Write-only remote value" />
            </label>
            <button type="submit" className="button">
              Push To Vercel
            </button>
          </form>
        </SectionCard>

        <SectionCard
          title="Admin audit trail"
          description="Recent control-plane actions recorded for traceability and future compliance workflows."
        >
          <table>
            <thead>
              <tr>
                <th>When</th>
                <th>Action</th>
                <th>Target</th>
                <th>Actor</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.auditLogs.length > 0 ? (
                dashboard.auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td>{log.createdAt ?? "Not set"}</td>
                    <td>{log.actionType}</td>
                    <td>
                      {log.targetType}: {log.targetKey}
                    </td>
                    <td>{log.actorEmail ?? "Unknown"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>No admin audit activity recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </SectionCard>
      </section>
    </div>
  );
}
