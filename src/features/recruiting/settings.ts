import { getFeatureById } from "@/features/registry";
import { getPlatformAdminDashboardData } from "@/features/platform/data";

import {
  defaultRecruitingBoardProviders,
  defaultRecruitingRedactionPresets,
  defaultRecruitingStageDefinitions,
  defaultRecruitingSubmissionTemplates
} from "./catalog";
import type {
  RecruitingRedactionPreset,
  RecruitingSettings,
  RecruitingStageDefinition,
  RecruitingSubmissionTemplate
} from "./types";

function asStageDefinitions(value: unknown): RecruitingStageDefinition[] {
  if (!Array.isArray(value)) {
    return defaultRecruitingStageDefinitions;
  }

  const parsed = value
    .map((entry) => {
      if (!entry || typeof entry !== "object") {
        return null;
      }

      const candidate = entry as Record<string, unknown>;
      const key = typeof candidate.key === "string" ? candidate.key : null;
      const label = typeof candidate.label === "string" ? candidate.label : null;

      if (!key || !label) {
        return null;
      }

      return {
        key,
        label,
        colorToken:
          typeof candidate.colorToken === "string" ? candidate.colorToken : "slate",
        interviewerVisible: Boolean(candidate.interviewerVisible)
      } satisfies RecruitingStageDefinition;
    })
    .filter((entry): entry is RecruitingStageDefinition => Boolean(entry));

  return parsed.length > 0 ? parsed : defaultRecruitingStageDefinitions;
}

function asSubmissionTemplates(value: unknown): RecruitingSubmissionTemplate[] {
  if (!Array.isArray(value)) {
    return defaultRecruitingSubmissionTemplates;
  }

  const parsed = value
    .map((entry) => {
      if (!entry || typeof entry !== "object") {
        return null;
      }

      const candidate = entry as Record<string, unknown>;
      const key = typeof candidate.key === "string" ? candidate.key : null;
      const name = typeof candidate.name === "string" ? candidate.name : null;

      if (!key || !name) {
        return null;
      }

      return {
        key,
        name,
        tone: typeof candidate.tone === "string" ? candidate.tone : "concise",
        sections: Array.isArray(candidate.sections)
          ? candidate.sections.filter((item): item is string => typeof item === "string")
          : [],
        defaultRedactions: Array.isArray(candidate.defaultRedactions)
          ? candidate.defaultRedactions.filter((item): item is string => typeof item === "string")
          : []
      } satisfies RecruitingSubmissionTemplate;
    })
    .filter((entry): entry is RecruitingSubmissionTemplate => Boolean(entry));

  return parsed.length > 0 ? parsed : defaultRecruitingSubmissionTemplates;
}

function asRedactionPresets(value: unknown): RecruitingRedactionPreset[] {
  if (!Array.isArray(value)) {
    return defaultRecruitingRedactionPresets;
  }

  const parsed = value
    .map((entry) => {
      if (!entry || typeof entry !== "object") {
        return null;
      }

      const candidate = entry as Record<string, unknown>;
      const key = typeof candidate.key === "string" ? candidate.key : null;
      const name = typeof candidate.name === "string" ? candidate.name : null;

      if (!key || !name) {
        return null;
      }

      return {
        key,
        name,
        description:
          typeof candidate.description === "string" ? candidate.description : "",
        fields: Array.isArray(candidate.fields)
          ? candidate.fields.filter((item): item is string => typeof item === "string")
          : []
      } satisfies RecruitingRedactionPreset;
    })
    .filter((entry): entry is RecruitingRedactionPreset => Boolean(entry));

  return parsed.length > 0 ? parsed : defaultRecruitingRedactionPresets;
}

function asStringArray(value: unknown, fallback: readonly string[]) {
  if (!Array.isArray(value)) {
    return [...fallback];
  }

  const parsed = value.filter((item): item is string => typeof item === "string");
  return parsed.length > 0 ? parsed : [...fallback];
}

export async function getRecruitingSettings(): Promise<RecruitingSettings> {
  const dashboard = await getPlatformAdminDashboardData();
  const byKey = new Map(
    dashboard.settings
      .filter((setting) => setting.scope === "recruiting" || setting.scope === "global")
      .map((setting) => [`${setting.scope}:${setting.key}`, setting.valueJson])
  );
  const feature = getFeatureById("recruiting-ats");
  const getSetting = (key: string) =>
    byKey.get(`recruiting:${key}`) ?? byKey.get(`global:${key}`);

  return {
    stageDefinitions: asStageDefinitions(getSetting("recruiting.stageDefinitions")),
    submissionTemplates: asSubmissionTemplates(
      getSetting("recruiting.submissionTemplates")
    ),
    redactionPresets: asRedactionPresets(getSetting("recruiting.redactionPresets")),
    defaultBoardProviders: asStringArray(
      getSetting("recruiting.defaultBoardProviders"),
      defaultRecruitingBoardProviders
    ),
    savedSearchPresets: asStringArray(
      getSetting("recruiting.savedSearchPresets"),
      []
    ),
    settingsKeys: feature?.settingsKeys ?? []
  };
}
