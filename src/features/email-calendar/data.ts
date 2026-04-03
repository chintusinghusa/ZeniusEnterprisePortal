import { getConnectorAdapter } from "@/features/platform/connectors";

import type {
  EmailCalendarAttentionItem,
  EmailCalendarEventItem,
  EmailCalendarMailItem,
  EmailCalendarWorkspaceData
} from "./types";

function formatGraphErrorSummary(summary: string, missing: string[]) {
  if (missing.length === 0) {
    return summary;
  }

  return `${summary} Missing: ${missing.join(", ")}.`;
}

function mapMailItems(messages: Array<Record<string, unknown>>): EmailCalendarMailItem[] {
  return messages.map((message, index) => {
    const from = typeof message.from === "object" && message.from
      ? (message.from as Record<string, unknown>)
      : null;
    const emailAddress = from && typeof from.emailAddress === "object" && from.emailAddress
      ? (from.emailAddress as Record<string, unknown>)
      : null;

    return {
      id: String(message.id ?? `mail-${index}`),
      subject: String(message.subject ?? "Untitled message"),
      senderName: String(emailAddress?.name ?? emailAddress?.address ?? "Unknown sender"),
      senderEmail: typeof emailAddress?.address === "string" ? emailAddress.address : null,
      receivedAt: typeof message.receivedDateTime === "string" ? message.receivedDateTime : null,
      isRead: Boolean(message.isRead),
      importance:
        message.importance === "high" || message.importance === "low"
          ? message.importance
          : "normal",
      preview: typeof message.bodyPreview === "string" ? message.bodyPreview : null,
      webLink: typeof message.webLink === "string" ? message.webLink : null
    };
  });
}

function mapEventItems(events: Array<Record<string, unknown>>): EmailCalendarEventItem[] {
  return events.map((event, index) => {
    const location = typeof event.location === "object" && event.location
      ? (event.location as Record<string, unknown>)
      : null;
    const start = typeof event.start === "object" && event.start
      ? (event.start as Record<string, unknown>)
      : null;
    const end = typeof event.end === "object" && event.end
      ? (event.end as Record<string, unknown>)
      : null;

    return {
      id: String(event.id ?? `event-${index}`),
      subject: String(event.subject ?? "Untitled event"),
      startAt: typeof start?.dateTime === "string" ? start.dateTime : null,
      endAt: typeof end?.dateTime === "string" ? end.dateTime : null,
      isAllDay: Boolean(event.isAllDay),
      locationLabel: typeof location?.displayName === "string" ? location.displayName : null,
      webLink: typeof event.webLink === "string" ? event.webLink : null
    };
  });
}

function buildAttentionItems(mail: EmailCalendarMailItem[], events: EmailCalendarEventItem[], readinessSummary: string): EmailCalendarAttentionItem[] {
  const unreadCount = mail.filter((item) => !item.isRead).length;
  const highImportanceCount = mail.filter((item) => item.importance === "high").length;
  const now = Date.now();
  const upcomingTodayCount = events.filter((item) => {
    if (!item.startAt) {
      return false;
    }

    const time = new Date(item.startAt).getTime();
    if (Number.isNaN(time)) {
      return false;
    }

    return time >= now && time <= now + 24 * 60 * 60 * 1000;
  }).length;

  return [
    {
      label: "Unread mail",
      value: String(unreadCount),
      tone: unreadCount > 0 ? "warning" : "info"
    },
    {
      label: "High priority",
      value: String(highImportanceCount),
      tone: highImportanceCount > 0 ? "warning" : "info"
    },
    {
      label: "Meetings in 24h",
      value: String(upcomingTodayCount),
      tone: upcomingTodayCount > 0 ? "warning" : "info"
    },
    {
      label: "Workspace status",
      value: readinessSummary,
      tone: "info"
    }
  ];
}

export async function getEmailCalendarWorkspaceData(): Promise<EmailCalendarWorkspaceData> {
  const adapter = getConnectorAdapter("microsoft-graph");

  if (!adapter) {
    return {
      source: "readiness-only",
      mail: [],
      events: [],
      attention: [
        {
          label: "Workspace status",
          value: "Microsoft Graph adapter is not registered.",
          tone: "warning"
        }
      ],
      readiness: {
        ready: false,
        summary: "Microsoft Graph adapter is not registered.",
        missing: ["microsoft-graph-adapter"]
      },
      health: {
        status: "planned",
        summary: "Microsoft Graph adapter is not registered."
      }
    };
  }

  const [readiness, health, mailResult, calendarResult] = await Promise.all([
    adapter.getReadiness(),
    adapter.getHealthSummary(),
    adapter.execute("list_mail"),
    adapter.execute("list_calendar")
  ]);

  if (!readiness.ready || !mailResult.ok || !calendarResult.ok) {
    const failureSummary = !readiness.ready
      ? formatGraphErrorSummary(readiness.summary, readiness.missing)
      : !mailResult.ok
        ? mailResult.summary
        : calendarResult.summary;

    return {
      source: "readiness-only",
      mail: [],
      events: [],
      attention: [
        {
          label: "Workspace status",
          value: failureSummary,
          tone: "warning"
        }
      ],
      readiness,
      health: {
        status: !readiness.ready ? "planned" : "degraded",
        summary: failureSummary
      }
    };
  }

  const mail = mapMailItems(
    Array.isArray(mailResult.details?.messages)
      ? (mailResult.details?.messages as Array<Record<string, unknown>>)
      : []
  );
  const events = mapEventItems(
    Array.isArray(calendarResult.details?.events)
      ? (calendarResult.details?.events as Array<Record<string, unknown>>)
      : []
  );

  return {
    source: "graph",
    mail,
    events,
    attention: buildAttentionItems(mail, events, readiness.summary),
    readiness,
    health: {
      status: "healthy",
      summary: "Inbox and agenda were retrieved from Microsoft Graph."
    }
  };
}

export async function getEmailCalendarHealthSummary() {
  const workspace = await getEmailCalendarWorkspaceData();

  return {
    status: workspace.health.status,
    summary: workspace.health.summary,
    ready: workspace.readiness.ready,
    missing: workspace.readiness.missing,
    mailCount: workspace.mail.length,
    unreadCount: workspace.mail.filter((item) => !item.isRead).length,
    eventCount: workspace.events.length
  };
}
