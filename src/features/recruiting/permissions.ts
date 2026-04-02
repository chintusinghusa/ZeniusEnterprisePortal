import { hasCapability } from "@/features/rbac/permissions";
import type { PortalUserContext } from "@/features/rbac/types";

export function canViewRecruiting(userContext: PortalUserContext) {
  return hasCapability(userContext.capabilities, "recruiting.view");
}

export function canManageRecruitingJobs(userContext: PortalUserContext) {
  return hasCapability(userContext.capabilities, "recruiting.jobs.manage");
}

export function canManageRecruitingCandidates(userContext: PortalUserContext) {
  return hasCapability(userContext.capabilities, "recruiting.candidates.manage");
}

export function canManageRecruitingPipeline(userContext: PortalUserContext) {
  return hasCapability(userContext.capabilities, "recruiting.pipeline.manage");
}

export function canManageRecruitingBoards(userContext: PortalUserContext) {
  return hasCapability(userContext.capabilities, "recruiting.boards.manage");
}

export function canManageRecruitingSubmissions(userContext: PortalUserContext) {
  return hasCapability(userContext.capabilities, "recruiting.submissions.manage");
}

export function canManageRecruitingAdmin(userContext: PortalUserContext) {
  return hasCapability(userContext.capabilities, "recruiting.admin.manage");
}

export function canManageRecruitingImports(userContext: PortalUserContext) {
  return hasCapability(userContext.capabilities, "recruiting.import_export.manage");
}
