export type EmailCalendarMailItem = {
  id: string;
  subject: string;
  senderName: string;
  senderEmail: string | null;
  receivedAt: string | null;
  isRead: boolean;
  importance: "low" | "normal" | "high";
  preview: string | null;
  webLink: string | null;
};

export type EmailCalendarEventItem = {
  id: string;
  subject: string;
  startAt: string | null;
  endAt: string | null;
  isAllDay: boolean;
  locationLabel: string | null;
  webLink: string | null;
};

export type EmailCalendarAttentionItem = {
  label: string;
  value: string;
  tone: "info" | "warning";
};

export type EmailCalendarWorkspaceData = {
  source: "graph" | "readiness-only";
  mail: EmailCalendarMailItem[];
  events: EmailCalendarEventItem[];
  attention: EmailCalendarAttentionItem[];
  readiness: {
    ready: boolean;
    summary: string;
    missing: string[];
  };
  health: {
    status: "healthy" | "degraded" | "planned";
    summary: string;
  };
};
