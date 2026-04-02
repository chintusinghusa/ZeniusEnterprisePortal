import type { PortalCapability } from "@/features/rbac/types";

export type FeatureKind = "platform" | "module" | "integration";

export type FeatureStatus = "planned" | "active" | "pilot";

export type FeatureHealth = "healthy" | "degraded" | "planned";

export type ProvisioningState = "ready" | "setup_required" | "in_progress";

export type FeatureIconKey =
  | "layout-grid"
  | "calendar-days"
  | "database"
  | "users-round"
  | "plug-zap"
  | "shield-check";

export type ConnectorAuthModel =
  | "oauth_delegated"
  | "service_role"
  | "api_key"
  | "webhook"
  | "none";

export type ConnectorSyncMode = "read" | "write" | "webhook" | "scheduled";

export type ConnectorHealth = "healthy" | "degraded" | "planned";

export type PlatformFeatureDefinition = {
  id: string;
  slug: string;
  name: string;
  description: string;
  owner: string;
  status: FeatureStatus;
  kind: FeatureKind;
  route: `/${string}`;
  highlights: string[];
  requiredCapabilities: PortalCapability[];
  dependsOn: string[];
  navigation: {
    showInNav: boolean;
    label: string;
    icon: FeatureIconKey;
    order: number;
  };
  subnavigation?: Array<{
    label: string;
    href: `/${string}`;
    order: number;
    requiredCapabilities?: PortalCapability[];
  }>;
  settingsKeys?: string[];
  operations: {
    health: FeatureHealth;
    provisioningState: ProvisioningState;
    featureFlagKey?: string | null;
  };
};

export type ConnectorDefinition = {
  key: string;
  name: string;
  description: string;
  authModel: ConnectorAuthModel;
  syncModes: ConnectorSyncMode[];
  status: FeatureStatus;
  health: ConnectorHealth;
  owningFeatureIds: string[];
};

export type FeatureNavigationItem = {
  id: string;
  label: string;
  href: PlatformFeatureDefinition["route"];
  icon: FeatureIconKey;
  requiredCapabilities: PortalCapability[];
  status: FeatureStatus;
};
