import type {
  RecruitingRedactionPreset,
  RecruitingStageDefinition,
  RecruitingSubmissionTemplate
} from "./types";

export const recruitingPriorityOptions = ["Critical", "High", "Medium", "Low"] as const;

export const defaultRecruitingStageDefinitions: RecruitingStageDefinition[] = [
  { key: "pipeline", label: "Pipeline", colorToken: "slate", interviewerVisible: false },
  { key: "review", label: "Review", colorToken: "blue", interviewerVisible: false },
  {
    key: "hiring-manager-review",
    label: "Hiring Manager Review",
    colorToken: "violet",
    interviewerVisible: true
  },
  {
    key: "panel-interview",
    label: "Panel Interview",
    colorToken: "amber",
    interviewerVisible: true
  },
  { key: "interview", label: "Interview", colorToken: "orange", interviewerVisible: true },
  { key: "submitted", label: "Submitted", colorToken: "green", interviewerVisible: true },
  { key: "offer-pending", label: "Offer Pending", colorToken: "emerald", interviewerVisible: true },
  { key: "closed", label: "Closed", colorToken: "zinc", interviewerVisible: false }
];

export const defaultRecruitingSubmissionTemplates: RecruitingSubmissionTemplate[] = [
  {
    key: "executive-summary",
    name: "Executive Summary Submission",
    tone: "concise",
    sections: ["Profile Summary", "Role Alignment", "Key Skills", "Availability"],
    defaultRedactions: ["phone", "home_address"]
  },
  {
    key: "technical-shortlist",
    name: "Technical Shortlist",
    tone: "technical",
    sections: ["Summary", "Certifications", "Platform Experience", "Client Relevance"],
    defaultRedactions: ["phone", "personal_email", "compensation_history"]
  }
];

export const defaultRecruitingRedactionPresets: RecruitingRedactionPreset[] = [
  {
    key: "client-safe",
    name: "Client Safe",
    description: "Removes direct contact and compensation details.",
    fields: ["phone", "home_address", "compensation_history", "personal_email"]
  },
  {
    key: "interview-safe",
    name: "Interview Safe",
    description: "Preserves skills and experience while hiding direct contact data.",
    fields: ["phone", "home_address", "personal_email"]
  }
];

export const defaultRecruitingBoardProviders = ["linkedin", "dice"] as const;

export function normalizeRecruitingPriority(priority: string | null | undefined) {
  const normalized = (priority ?? "").trim().toLowerCase();

  switch (normalized) {
    case "critical":
      return "Critical";
    case "high":
      return "High";
    case "low":
      return "Low";
    default:
      return "Medium";
  }
}

export function getPriorityTone(priority: string | null | undefined) {
  switch (normalizeRecruitingPriority(priority).toLowerCase()) {
    case "critical":
      return "priority-critical";
    case "high":
      return "priority-high";
    case "low":
      return "priority-low";
    default:
      return "priority-medium";
  }
}

export function getStageDefinition(
  definitions: RecruitingStageDefinition[],
  stage: string | null | undefined
) {
  const normalizedStage = (stage ?? "").trim().toLowerCase();

  return (
    definitions.find(
      (definition) =>
        definition.label.toLowerCase() === normalizedStage ||
        definition.key.toLowerCase() === normalizedStage.replaceAll(/\s+/g, "-")
    ) ?? null
  );
}
