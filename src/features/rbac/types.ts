export type PortalRole =
  | "employee"
  | "recruiter"
  | "recruiting_manager"
  | "growth_manager"
  | "platform_admin";

export type PortalCapability =
  | "portal.view"
  | "email_calendar.view"
  | "teaming.view"
  | "teaming.manage"
  | "recruiting.view"
  | "recruiting.manage"
  | "recruiting.jobs.manage"
  | "recruiting.candidates.manage"
  | "recruiting.pipeline.manage"
  | "recruiting.boards.manage"
  | "recruiting.submissions.manage"
  | "recruiting.admin.manage"
  | "recruiting.import_export.manage"
  | "integrations.view"
  | "integrations.manage"
  | "admin.manage";

export type PortalUserContext = {
  displayName: string;
  email: string | null;
  role: PortalRole;
  capabilities: PortalCapability[];
  source: "session" | "supabase" | "development";
};
