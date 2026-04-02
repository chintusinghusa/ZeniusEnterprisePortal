import { getConnectorByKey, getFeatureById } from "@/features/registry";

export type MicrosoftGraphSummary = {
  mailEnabled: boolean;
  calendarEnabled: boolean;
  nextSteps: string[];
};

export function getMicrosoftGraphSummary(): MicrosoftGraphSummary {
  const emailCalendarFeature = getFeatureById("email-calendar");
  const graphConnector = getConnectorByKey("microsoft-graph");

  return {
    mailEnabled: Boolean(emailCalendarFeature && graphConnector),
    calendarEnabled: Boolean(emailCalendarFeature && graphConnector),
    nextSteps: [
      "Request delegated Graph scopes for Mail.Read and Calendars.Read",
      "Add server actions for inbox and agenda retrieval",
      "Persist user-specific preferences in Supabase"
    ]
  };
}
