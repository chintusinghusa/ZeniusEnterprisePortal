import { AccessDenied } from "@/components/access-denied";
import { MetricCard, SectionCard } from "@/components/cards";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { getEmailCalendarWorkspaceData } from "@/features/email-calendar/data";
import { getMicrosoftGraphSummary } from "@/lib/microsoft-graph";

function formatDateTime(value: string | null) {
  if (!value) {
    return "Unknown time";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown time";
  }

  return date.toLocaleString();
}

export default async function EmailCalendarPage() {
  const [userContext, workspace] = await Promise.all([
    getPortalUserContext(),
    getEmailCalendarWorkspaceData()
  ]);
  const accessState = await getFeatureGovernanceState(userContext, "email-calendar");

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Email and calendar access is limited by employee permissions"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant Microsoft collaboration access in employee profiles to open this feature.`}
      />
    );
  }

  const summary = getMicrosoftGraphSummary();
  const unreadCount = workspace.mail.filter((item) => !item.isRead).length;
  const upcomingCount = workspace.events.length;

  return (
    <div>
      <section className="metrics-grid">
        <MetricCard
          label="Inbox items"
          value={String(workspace.mail.length)}
          detail="Most recent messages pulled from the signed-in employee mailbox."
        />
        <MetricCard
          label="Unread"
          value={String(unreadCount)}
          detail="Messages still needing employee attention."
        />
        <MetricCard
          label="Agenda items"
          value={String(upcomingCount)}
          detail="Upcoming meetings from the next three days."
        />
        <MetricCard
          label="Graph"
          value={workspace.readiness.ready ? "Ready" : "Needs setup"}
          detail={workspace.health.summary}
        />
      </section>

      <section className="two-column-grid">
        <SectionCard
          title="Microsoft 365 workspace"
          description="The Email & Calendar module now surfaces live inbox and agenda context for daily employee use."
        >
          <div className={`status-banner ${workspace.source === "readiness-only" ? "status-banner-error" : ""}`}>
            <strong>
              {workspace.source === "graph" ? "Live Microsoft Graph session" : "Readiness-only mode"}
            </strong>
            <span>
              {workspace.source === "graph"
                ? "Inbox and agenda are being read from your current delegated Microsoft session."
                : workspace.health.summary}
            </span>
          </div>
          <ul>
            <li>Mail integration enabled in architecture: {summary.mailEnabled ? "yes" : "not yet"}</li>
            <li>Calendar integration enabled in architecture: {summary.calendarEnabled ? "yes" : "not yet"}</li>
            <li>Runtime rollout: {accessState.rolloutState}</li>
            <li>Provisioning state: {accessState.provisioningState}</li>
            <li>
              Missing prerequisites: {workspace.readiness.missing.length > 0 ? workspace.readiness.missing.join(", ") : "none"}
            </li>
          </ul>
          <p>
            <a className="button-secondary" href="/portal/email-calendar">
              Refresh Workspace
            </a>
          </p>
        </SectionCard>

        <SectionCard
          title="Needs attention"
          description="Derived highlights help employees scan what matters first without opening Outlook immediately."
        >
          <div className="insight-grid">
            {workspace.attention.map((item) => (
              <article key={item.label} className={`insight-card ${item.tone === "warning" ? "insight-card-warning" : ""}`}>
                <strong>{item.label}</strong>
                <p>{item.value}</p>
              </article>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Inbox overview"
          description="Recent mail is normalized into a portal-friendly view with sender context, previews, and Outlook links."
        >
          <div className="list-stack">
            {workspace.mail.length > 0 ? (
              workspace.mail.map((message) => (
                <article key={message.id} className="timeline-item">
                  <div className="timeline-meta">
                    <strong>
                      {message.subject}
                      {!message.isRead ? " · unread" : ""}
                      {message.importance === "high" ? " · high priority" : ""}
                    </strong>
                    <span>{formatDateTime(message.receivedAt)}</span>
                  </div>
                  <p>
                    {message.senderName}
                    {message.senderEmail ? ` · ${message.senderEmail}` : ""}
                  </p>
                  <p>{message.preview ?? "No message preview available."}</p>
                  {message.webLink ? (
                    <p>
                      <a className="button-secondary" href={message.webLink} target="_blank" rel="noreferrer">
                        Open in Outlook
                      </a>
                    </p>
                  ) : null}
                </article>
              ))
            ) : (
              <p>
                {workspace.source === "graph"
                  ? "No inbox messages were returned in the current workspace window."
                  : "Sign in with Microsoft and grant delegated access to view live inbox data here."}
              </p>
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Agenda"
          description="Upcoming meetings are grouped into a simple, readable agenda without turning this into a full scheduling product."
        >
          <div className="list-stack">
            {workspace.events.length > 0 ? (
              workspace.events.map((event) => (
                <article key={event.id} className="timeline-item">
                  <div className="timeline-meta">
                    <strong>{event.subject}</strong>
                    <span>
                      {formatDateTime(event.startAt)}
                      {event.endAt ? ` to ${formatDateTime(event.endAt)}` : ""}
                    </span>
                  </div>
                  <p>
                    {event.isAllDay ? "All-day event" : "Scheduled meeting"}
                    {event.locationLabel ? ` · ${event.locationLabel}` : ""}
                  </p>
                  {event.webLink ? (
                    <p>
                      <a className="button-secondary" href={event.webLink} target="_blank" rel="noreferrer">
                        Open in Outlook
                      </a>
                    </p>
                  ) : null}
                </article>
              ))
            ) : (
              <p>
                {workspace.source === "graph"
                  ? "No upcoming calendar events were returned in the current agenda window."
                  : "Sign in with Microsoft and grant delegated access to view your agenda here."}
              </p>
            )}
          </div>
        </SectionCard>
      </section>
    </div>
  );
}
