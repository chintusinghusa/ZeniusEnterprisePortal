import type { ConnectorDefinition, PlatformFeatureDefinition } from "@/types/feature";

export type PlatformSetting = {
  id: string;
  key: string;
  valueJson: unknown;
  scope: string;
  description: string | null;
  updatedAt: string | null;
};

export type FeatureRuntimeState = {
  id: string;
  featureId: string;
  rolloutState: "enabled" | "limited" | "disabled";
  provisioningOverride: "ready" | "setup_required" | "in_progress" | null;
  notes: string | null;
  updatedAt: string | null;
};

export type PlatformHealthSnapshot = {
  id: string;
  subjectType: "platform" | "feature" | "connector" | "environment";
  subjectKey: string;
  status: "healthy" | "degraded" | "planned" | "setup_required";
  summary: string;
  checkedAt: string | null;
};

export type AdminAuditLog = {
  id: string;
  actorEmail: string | null;
  actionType: string;
  targetType: string;
  targetKey: string;
  summary: string;
  createdAt: string | null;
};

export type IntegrationConnectionSummary = {
  id: string;
  providerKey: string;
  displayName: string;
  status: string;
  config: Record<string, unknown>;
  createdAt: string | null;
};

export type SyncRunSummary = {
  id: string;
  connectionId: string;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  details: Record<string, unknown>;
  triggerSource?: string | null;
  retryCount?: number;
  failureReason?: string | null;
  nextRetryAt?: string | null;
  actorEmail?: string | null;
};

export type PlatformNotification = {
  id: string;
  severity: "info" | "warning" | "critical";
  title: string;
  message: string;
  sourceType: "connector" | "feature" | "environment" | "platform";
  sourceKey: string;
  acknowledgedAt: string | null;
  createdAt: string | null;
};

export type EnvironmentProviderStatus = {
  provider: "local_file" | "vercel";
  label: string;
  status: "ready" | "planned" | "misconfigured";
  supportsRead: boolean;
  supportsWrite: boolean;
  summary: string;
};

export type ManagedEnvironmentVariable = {
  key: string;
  label: string;
  description: string;
  kind: "secret" | "plain";
  editable: boolean;
  requiredFor: string[];
  provider: "local_file" | "vercel";
  runtimePresent: boolean;
  managedPresent: boolean;
  status: "active" | "pending_restart" | "missing";
};

export type PlatformHealthItem = {
  key: string;
  label: string;
  category: "platform" | "feature" | "connector" | "environment";
  status: "healthy" | "degraded" | "planned" | "setup_required";
  summary: string;
};

export type PlatformAdminDashboardData = {
  source: "supabase" | "development";
  features: PlatformFeatureDefinition[];
  connectors: ConnectorDefinition[];
  settings: PlatformSetting[];
  featureRuntimeStates: FeatureRuntimeState[];
  healthSnapshots: PlatformHealthSnapshot[];
  auditLogs: AdminAuditLog[];
  integrationConnections: IntegrationConnectionSummary[];
  syncRuns: SyncRunSummary[];
  notifications: PlatformNotification[];
  environmentProviders: EnvironmentProviderStatus[];
  managedEnvironmentVariables: ManagedEnvironmentVariable[];
  healthItems: PlatformHealthItem[];
};
