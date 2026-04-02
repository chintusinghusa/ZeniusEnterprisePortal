import { getFeatureById } from "@/features/registry";

import type { PortalCapability, PortalRole } from "./types";

export const roleLabels: Record<PortalRole, string> = {
  employee: "Employee",
  recruiter: "Recruiter",
  recruiting_manager: "Recruiting Manager",
  growth_manager: "Growth Manager",
  platform_admin: "Platform Admin"
};

const roleCapabilities: Record<PortalRole, PortalCapability[]> = {
  employee: ["portal.view", "email_calendar.view"],
  recruiter: [
    "portal.view",
    "email_calendar.view",
    "recruiting.view",
    "recruiting.manage",
    "recruiting.jobs.manage",
    "recruiting.candidates.manage",
    "recruiting.pipeline.manage",
    "recruiting.boards.manage",
    "recruiting.submissions.manage"
  ],
  recruiting_manager: [
    "portal.view",
    "email_calendar.view",
    "recruiting.view",
    "recruiting.manage",
    "recruiting.jobs.manage",
    "recruiting.candidates.manage",
    "recruiting.pipeline.manage",
    "recruiting.boards.manage",
    "recruiting.submissions.manage",
    "recruiting.admin.manage",
    "recruiting.import_export.manage",
    "integrations.view"
  ],
  growth_manager: [
    "portal.view",
    "email_calendar.view",
    "teaming.view",
    "teaming.manage",
    "integrations.view"
  ],
  platform_admin: [
    "portal.view",
    "email_calendar.view",
    "teaming.view",
    "teaming.manage",
    "recruiting.view",
    "recruiting.manage",
    "recruiting.jobs.manage",
    "recruiting.candidates.manage",
    "recruiting.pipeline.manage",
    "recruiting.boards.manage",
    "recruiting.submissions.manage",
    "recruiting.admin.manage",
    "recruiting.import_export.manage",
    "integrations.view",
    "integrations.manage",
    "admin.manage"
  ]
};

export function getCapabilitiesForRole(role: PortalRole): PortalCapability[] {
  return roleCapabilities[role];
}

export function hasCapability(
  capabilities: PortalCapability[],
  capability: PortalCapability
) {
  return capabilities.includes(capability);
}

export function hasFeatureAccess(
  capabilities: PortalCapability[],
  featureId: string
) {
  const feature = getFeatureById(featureId);

  if (!feature) {
    return false;
  }

  return feature.requiredCapabilities.every((capability) => capabilities.includes(capability));
}
