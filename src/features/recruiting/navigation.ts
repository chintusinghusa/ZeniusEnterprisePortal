import { getFeatureById } from "@/features/registry";
import type { PortalUserContext } from "@/features/rbac/types";

export type RecruitingSubnavigationItem = {
  label: string;
  href: `/${string}`;
};

export function getRecruitingSubnavigation(
  userContext: PortalUserContext
): RecruitingSubnavigationItem[] {
  const feature = getFeatureById("recruiting-ats");

  if (!feature?.subnavigation) {
    return [];
  }

  return feature.subnavigation
    .filter((item) =>
      (item.requiredCapabilities ?? []).every((capability) =>
        userContext.capabilities.includes(capability)
      )
    )
    .sort((left, right) => left.order - right.order)
    .map(({ label, href }) => ({ label, href }));
}
