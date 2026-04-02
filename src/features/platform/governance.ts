import { getFeatureById, getFeatureBySlug, getVisibleNavigationItems } from "@/features/registry";
import type { PortalCapability, PortalUserContext } from "@/features/rbac/types";
import type { FeatureNavigationItem } from "@/types/feature";

import { getPlatformAdminDashboardData } from "./data";

export type FeatureGovernanceState = {
  featureId: string;
  visibleInNav: boolean;
  routeAllowed: boolean;
  actionsEnabled: boolean;
  rolloutState: "enabled" | "limited" | "disabled";
  provisioningState: "ready" | "setup_required" | "in_progress";
  reason: string | null;
};

function hasAdminCapability(capabilities: PortalCapability[]) {
  return capabilities.includes("admin.manage");
}

export async function getFeatureGovernanceState(
  userContext: PortalUserContext,
  featureId: string
): Promise<FeatureGovernanceState> {
  const feature = getFeatureById(featureId);

  if (!feature) {
    return {
      featureId,
      visibleInNav: false,
      routeAllowed: false,
      actionsEnabled: false,
      rolloutState: "disabled",
      provisioningState: "setup_required",
      reason: "Feature is not registered."
    };
  }

  const dashboard = await getPlatformAdminDashboardData();
  const runtimeState = dashboard.featureRuntimeStates.find((entry) => entry.featureId === featureId);
  const rolloutState = runtimeState?.rolloutState ?? "enabled";
  const provisioningState =
    runtimeState?.provisioningOverride ?? feature.operations.provisioningState;
  const hasFeatureCapabilities = feature.requiredCapabilities.every((capability) =>
    userContext.capabilities.includes(capability)
  );

  if (!hasFeatureCapabilities) {
    return {
      featureId,
      visibleInNav: false,
      routeAllowed: false,
      actionsEnabled: false,
      rolloutState,
      provisioningState,
      reason: "Required capabilities are missing."
    };
  }

  if (rolloutState === "disabled") {
    return {
      featureId,
      visibleInNav: false,
      routeAllowed: false,
      actionsEnabled: false,
      rolloutState,
      provisioningState,
      reason: "Feature is disabled by runtime governance."
    };
  }

  if (rolloutState === "limited" && !hasAdminCapability(userContext.capabilities)) {
    return {
      featureId,
      visibleInNav: false,
      routeAllowed: false,
      actionsEnabled: false,
      rolloutState,
      provisioningState,
      reason: "Feature is in limited rollout for platform admins only."
    };
  }

  return {
    featureId,
    visibleInNav: feature.navigation.showInNav,
    routeAllowed: true,
    actionsEnabled: provisioningState === "ready",
    rolloutState,
    provisioningState,
    reason:
      provisioningState === "ready"
        ? null
        : "Feature is viewable but actions are limited until provisioning is ready."
  };
}

export async function getGovernedNavigationItems(
  userContext: PortalUserContext
): Promise<FeatureNavigationItem[]> {
  const baseItems = getVisibleNavigationItems(userContext.capabilities);
  const states = await Promise.all(
    baseItems.map((item) => getFeatureGovernanceState(userContext, item.id))
  );
  const allowed = new Set(
    states.filter((state) => state.visibleInNav && state.routeAllowed).map((state) => state.featureId)
  );

  return baseItems.filter((item) => allowed.has(item.id));
}

export async function getFeatureGovernanceStateBySlug(
  userContext: PortalUserContext,
  slug: string
) {
  const feature = getFeatureBySlug(slug);

  if (!feature) {
    return null;
  }

  return getFeatureGovernanceState(userContext, feature.id);
}
