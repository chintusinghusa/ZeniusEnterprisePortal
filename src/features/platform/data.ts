import { promises as fs } from "fs";
import path from "path";
import { z } from "zod";

import { env, envWarnings, hasMicrosoftAuthConfig, hasSupabaseConfig, hasSupabaseServiceRole } from "@/config/env";
import { connectorRegistry, featureRegistry } from "@/features/registry";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { getConnectorAdapter } from "./connectors";
import { environmentManagementAdapters } from "./env-adapters";
import type {
  AdminAuditLog,
  EnvironmentProviderStatus,
  FeatureRuntimeState,
  IntegrationConnectionSummary,
  ManagedEnvironmentVariable,
  PlatformAdminDashboardData,
  PlatformHealthItem,
  PlatformHealthSnapshot,
  PlatformNotification,
  PlatformSetting,
  SyncRunSummary
} from "./types";

const platformSettingSchema = z.object({
  key: z.string().trim().min(2).max(120),
  value: z.string().trim().min(1).max(5000),
  scope: z.string().trim().min(2).max(80).default("global"),
  description: z.string().trim().max(500).optional()
});

const featureRuntimeStateSchema = z.object({
  featureId: z.string().trim().min(2).max(120),
  rolloutState: z.enum(["enabled", "limited", "disabled"]),
  provisioningOverride: z.enum(["ready", "setup_required", "in_progress"]).optional().or(z.literal("")),
  notes: z.string().trim().max(1000).optional()
});

const environmentVariableUpdateSchema = z.object({
  key: z.string().trim().min(2).max(120),
  value: z.string().max(5000),
  target: z.enum(["development"])
});

const integrationConnectionSchema = z.object({
  providerKey: z.string().trim().min(2).max(120),
  displayName: z.string().trim().min(2).max(120),
  status: z.string().trim().min(2).max(80),
  config: z.string().trim().max(5000).optional()
});

const syncRunActionSchema = z.object({
  connectionId: z.string().uuid("Select a valid integration connection."),
  action: z.enum(["run_now", "retry", "acknowledge"])
});

const remoteEnvironmentVariableSchema = z.object({
  key: z.string().trim().min(2).max(120),
  value: z.string().max(5000),
  environment: z.enum(["preview", "production", "development"]),
  kind: z.enum(["secret", "plain"]).default("secret")
});

type DbPlatformSettingRow = {
  id: string;
  key: string;
  value_json: unknown;
  scope: string;
  description: string | null;
  updated_at: string | null;
};

type DbAdminAuditLogRow = {
  id: string;
  actor_email: string | null;
  action_type: string;
  target_type: string;
  target_key: string;
  summary: string;
  created_at: string | null;
};

type DbFeatureRuntimeStateRow = {
  id: string;
  feature_id: string;
  rollout_state: "enabled" | "limited" | "disabled";
  provisioning_override: "ready" | "setup_required" | "in_progress" | null;
  notes: string | null;
  updated_at: string | null;
};

type DbPlatformHealthSnapshotRow = {
  id: string;
  subject_type: "platform" | "feature" | "connector" | "environment";
  subject_key: string;
  status: "healthy" | "degraded" | "planned" | "setup_required";
  summary: string;
  checked_at: string | null;
};

type DbIntegrationConnectionRow = {
  id: string;
  provider_key: string;
  display_name: string;
  status: string;
  config: Record<string, unknown>;
  created_at: string | null;
};

type DbSyncRunRow = {
  id: string;
  connection_id: string;
  status: string;
  started_at: string | null;
  completed_at: string | null;
  details: Record<string, unknown>;
  trigger_source: string | null;
  retry_count: number | null;
  failure_reason: string | null;
  next_retry_at: string | null;
  actor_email: string | null;
};

type DbPlatformNotificationRow = {
  id: string;
  severity: "info" | "warning" | "critical";
  title: string;
  message: string;
  source_type: "connector" | "feature" | "environment" | "platform";
  source_key: string;
  acknowledged_at: string | null;
  created_at: string | null;
};

type EnvironmentVariableDescriptor = {
  key: string;
  label: string;
  description: string;
  kind: "secret" | "plain";
  editable: boolean;
  requiredFor: string[];
  provider: "local_file" | "vercel";
};

const managedEnvironmentVariables: EnvironmentVariableDescriptor[] = [
  {
    key: "NEXTAUTH_URL",
    label: "NextAuth URL",
    description: "Base callback URL for authentication and local app routing.",
    kind: "plain",
    editable: true,
    requiredFor: ["Authentication", "Local development"],
    provider: "local_file"
  },
  {
    key: "NEXTAUTH_SECRET",
    label: "NextAuth Secret",
    description: "Signing secret for auth sessions and CSRF protection.",
    kind: "secret",
    editable: true,
    requiredFor: ["Authentication"],
    provider: "local_file"
  },
  {
    key: "AUTH_MICROSOFT_ENTRA_ID_ID",
    label: "Entra Client ID",
    description: "Microsoft Entra application client identifier.",
    kind: "plain",
    editable: true,
    requiredFor: ["Microsoft Entra ID", "Email & Calendar"],
    provider: "local_file"
  },
  {
    key: "AUTH_MICROSOFT_ENTRA_ID_SECRET",
    label: "Entra Client Secret",
    description: "Microsoft Entra application secret.",
    kind: "secret",
    editable: true,
    requiredFor: ["Microsoft Entra ID", "Email & Calendar"],
    provider: "local_file"
  },
  {
    key: "AUTH_MICROSOFT_ENTRA_ID_TENANT_ID",
    label: "Entra Tenant ID",
    description: "Tenant identifier for Microsoft authentication.",
    kind: "plain",
    editable: true,
    requiredFor: ["Microsoft Entra ID", "Email & Calendar"],
    provider: "local_file"
  },
  {
    key: "SUPABASE_URL",
    label: "Supabase URL",
    description: "Supabase project URL used by browser and server clients.",
    kind: "plain",
    editable: true,
    requiredFor: ["Persistence", "Platform services"],
    provider: "local_file"
  },
  {
    key: "SUPABASE_ANON_KEY",
    label: "Supabase Anon Key",
    description: "Anon key used for server and browser app access.",
    kind: "secret",
    editable: true,
    requiredFor: ["Persistence", "Platform services"],
    provider: "local_file"
  },
  {
    key: "SUPABASE_SERVICE_ROLE_KEY",
    label: "Supabase Service Role Key",
    description: "Admin service role used for privileged server workflows.",
    kind: "secret",
    editable: true,
    requiredFor: ["Persistence", "Admin workflows"],
    provider: "local_file"
  },
  {
    key: "DEV_PORTAL_ROLE",
    label: "Development Portal Role",
    description: "Fallback local role when Microsoft auth is not active.",
    kind: "plain",
    editable: true,
    requiredFor: ["Local development", "RBAC testing"],
    provider: "local_file"
  },
  {
    key: "VERCEL_PROJECT_ID",
    label: "Vercel Project ID",
    description: "Future provider adapter target for deployed secret management.",
    kind: "plain",
    editable: false,
    requiredFor: ["Future Vercel adapter"],
    provider: "vercel"
  },
  {
    key: "VERCEL_TEAM_ID",
    label: "Vercel Team ID",
    description: "Future provider adapter target for deployed secret management.",
    kind: "plain",
    editable: false,
    requiredFor: ["Future Vercel adapter"],
    provider: "vercel"
  }
];

function mapPlatformSetting(row: DbPlatformSettingRow): PlatformSetting {
  return {
    id: row.id,
    key: row.key,
    valueJson: row.value_json,
    scope: row.scope,
    description: row.description,
    updatedAt: row.updated_at
  };
}

function mapAuditLog(row: DbAdminAuditLogRow): AdminAuditLog {
  return {
    id: row.id,
    actorEmail: row.actor_email,
    actionType: row.action_type,
    targetType: row.target_type,
    targetKey: row.target_key,
    summary: row.summary,
    createdAt: row.created_at
  };
}

function mapFeatureRuntimeState(row: DbFeatureRuntimeStateRow): FeatureRuntimeState {
  return {
    id: row.id,
    featureId: row.feature_id,
    rolloutState: row.rollout_state,
    provisioningOverride: row.provisioning_override,
    notes: row.notes,
    updatedAt: row.updated_at
  };
}

function mapHealthSnapshot(row: DbPlatformHealthSnapshotRow): PlatformHealthSnapshot {
  return {
    id: row.id,
    subjectType: row.subject_type,
    subjectKey: row.subject_key,
    status: row.status,
    summary: row.summary,
    checkedAt: row.checked_at
  };
}

function mapIntegrationConnection(row: DbIntegrationConnectionRow): IntegrationConnectionSummary {
  return {
    id: row.id,
    providerKey: row.provider_key,
    displayName: row.display_name,
    status: row.status,
    config: row.config ?? {},
    createdAt: row.created_at
  };
}

function mapSyncRun(row: DbSyncRunRow): SyncRunSummary {
  return {
    id: row.id,
    connectionId: row.connection_id,
    status: row.status,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    details: row.details ?? {},
    triggerSource: row.trigger_source,
    retryCount: row.retry_count ?? 0,
    failureReason: row.failure_reason,
    nextRetryAt: row.next_retry_at,
    actorEmail: row.actor_email
  };
}

function mapPlatformNotification(row: DbPlatformNotificationRow): PlatformNotification {
  return {
    id: row.id,
    severity: row.severity,
    title: row.title,
    message: row.message,
    sourceType: row.source_type,
    sourceKey: row.source_key,
    acknowledgedAt: row.acknowledged_at,
    createdAt: row.created_at
  };
}

function getEnvFilePath() {
  return path.join(process.cwd(), ".env.local");
}

async function readManagedEnvironmentFile() {
  try {
    const content = await fs.readFile(getEnvFilePath(), "utf8");
    const entries = new Map<string, string>();

    for (const line of content.split(/\r?\n/g)) {
      const trimmed = line.trim();

      if (!trimmed || trimmed.startsWith("#")) {
        continue;
      }

      const separatorIndex = trimmed.indexOf("=");

      if (separatorIndex === -1) {
        continue;
      }

      const key = trimmed.slice(0, separatorIndex).trim();
      const value = trimmed.slice(separatorIndex + 1);

      entries.set(key, value);
    }

    return entries;
  } catch {
    return new Map<string, string>();
  }
}

async function writeManagedEnvironmentFile(entries: Map<string, string>) {
  const lines = Array.from(entries.entries())
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`);

  await fs.writeFile(getEnvFilePath(), `${lines.join("\n")}\n`, "utf8");
}

function getManagedEnvironmentVariableState(
  descriptor: EnvironmentVariableDescriptor,
  fileEntries: Map<string, string>
): ManagedEnvironmentVariable {
  const runtimePresent = Boolean(process.env[descriptor.key]);
  const managedPresent = fileEntries.has(descriptor.key);
  const status = runtimePresent ? "active" : managedPresent ? "pending_restart" : "missing";

  return {
    key: descriptor.key,
    label: descriptor.label,
    description: descriptor.description,
    kind: descriptor.kind,
    editable: descriptor.editable,
    requiredFor: descriptor.requiredFor,
    provider: descriptor.provider,
    runtimePresent,
    managedPresent,
    status
  };
}

function getPlatformHealthItems(
  envVariables: ManagedEnvironmentVariable[],
  integrationConnections: IntegrationConnectionSummary[],
  syncRuns: SyncRunSummary[],
  runtimeStates: FeatureRuntimeState[],
  persistedSnapshots: PlatformHealthSnapshot[]
): PlatformHealthItem[] {
  const items: PlatformHealthItem[] = [];

  items.push(
    {
      key: "env-auth",
      label: "Authentication readiness",
      category: "environment",
      status: hasMicrosoftAuthConfig() ? "healthy" : "setup_required",
      summary: hasMicrosoftAuthConfig()
        ? "Microsoft authentication environment is configured."
        : "Authentication variables are missing or incomplete."
    },
    {
      key: "env-supabase",
      label: "Supabase readiness",
      category: "environment",
      status: hasSupabaseConfig() ? "healthy" : "setup_required",
      summary: hasSupabaseServiceRole()
        ? "Supabase runtime and service-role credentials are configured."
        : hasSupabaseConfig()
          ? "Supabase browser/runtime access is configured, but service-role credentials are missing."
          : "Supabase configuration is incomplete."
    }
  );

  for (const feature of featureRegistry) {
    const runtimeState = runtimeStates.find((entry) => entry.featureId === feature.id);
    const persisted = persistedSnapshots.find(
      (snapshot) => snapshot.subjectType === "feature" && snapshot.subjectKey === feature.id
    );

    items.push({
      key: feature.id,
      label: feature.name,
      category: "feature",
      status: persisted?.status ??
        (runtimeState?.provisioningOverride === "setup_required" ||
        feature.operations.provisioningState === "setup_required"
          ? "setup_required"
          : feature.operations.health),
      summary:
        persisted?.summary ??
        `${feature.status} feature with ${(runtimeState?.provisioningOverride ?? feature.operations.provisioningState).replaceAll("_", " ")} provisioning state and ${runtimeState?.rolloutState ?? "enabled"} rollout state.`
    });
  }

  for (const connector of connectorRegistry) {
    const matchingConnection = integrationConnections.find(
      (connection) => connection.providerKey === connector.key
    );
    const latestRun = syncRuns.find((run) => run.connectionId === matchingConnection?.id);
    const persisted = persistedSnapshots.find(
      (snapshot) => snapshot.subjectType === "connector" && snapshot.subjectKey === connector.key
    );

    items.push({
      key: connector.key,
      label: connector.name,
      category: "connector",
      status: persisted?.status ??
        (
        connector.health === "degraded"
          ? "degraded"
          : matchingConnection?.status.toLowerCase() === "error"
            ? "degraded"
            : connector.health),
      summary: persisted?.summary ?? (latestRun
        ? `Latest sync status: ${latestRun.status}.`
        : matchingConnection
          ? `Connection status: ${matchingConnection.status}.`
          : "No runtime connection record yet.")
    });
  }

  if (envWarnings.length > 0) {
    items.push({
      key: "env-warnings",
      label: "Environment schema warnings",
      category: "environment",
      status: "degraded",
      summary: `Schema warnings detected for: ${envWarnings.join(", ")}`
    });
  }

  for (const variable of envVariables.filter((entry) => entry.status !== "active")) {
    items.push({
      key: `env-${variable.key}`,
      label: variable.label,
      category: "environment",
      status: variable.status === "missing" ? "setup_required" : "degraded",
      summary:
        variable.status === "pending_restart"
          ? "Value is written to .env.local but requires a server restart to become active."
          : "Required or tracked environment value is missing."
    });
  }

  return items;
}

async function listFeatureRuntimeStates(): Promise<FeatureRuntimeState[]> {
  if (!hasSupabaseConfig()) {
    return [];
  }

  try {
    const supabase = hasSupabaseServiceRole()
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("feature_runtime_state")
      .select("id, feature_id, rollout_state, provisioning_override, notes, updated_at")
      .order("feature_id", { ascending: true });

    if (error) {
      throw error;
    }

    return (data ?? []).map((row) => mapFeatureRuntimeState(row as DbFeatureRuntimeStateRow));
  } catch {
    return [];
  }
}

async function listPlatformHealthSnapshots(): Promise<PlatformHealthSnapshot[]> {
  if (!hasSupabaseConfig()) {
    return [];
  }

  try {
    const supabase = hasSupabaseServiceRole()
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("platform_health_checks")
      .select("id, subject_type, subject_key, status, summary, checked_at")
      .order("checked_at", { ascending: false })
      .limit(50);

    if (error) {
      throw error;
    }

    return (data ?? []).map((row) => mapHealthSnapshot(row as DbPlatformHealthSnapshotRow));
  } catch {
    return [];
  }
}

async function listPlatformSettings(): Promise<PlatformSetting[]> {
  if (!hasSupabaseConfig()) {
    return [];
  }

  try {
    const supabase = hasSupabaseServiceRole()
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("platform_settings")
      .select("id, key, value_json, scope, description, updated_at")
      .order("key", { ascending: true });

    if (error) {
      throw error;
    }

    return (data ?? []).map((row) => mapPlatformSetting(row as DbPlatformSettingRow));
  } catch {
    return [];
  }
}

async function listAdminAuditLogs(): Promise<AdminAuditLog[]> {
  if (!hasSupabaseConfig()) {
    return [];
  }

  try {
    const supabase = hasSupabaseServiceRole()
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("admin_audit_logs")
      .select("id, actor_email, action_type, target_type, target_key, summary, created_at")
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) {
      throw error;
    }

    return (data ?? []).map((row) => mapAuditLog(row as DbAdminAuditLogRow));
  } catch {
    return [];
  }
}

async function listIntegrationConnections(): Promise<IntegrationConnectionSummary[]> {
  if (!hasSupabaseConfig()) {
    return [];
  }

  try {
    const supabase = hasSupabaseServiceRole()
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("integration_connections")
      .select("id, provider_key, display_name, status, config, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return (data ?? []).map((row) => mapIntegrationConnection(row as DbIntegrationConnectionRow));
  } catch {
    return [];
  }
}

async function listSyncRuns(): Promise<SyncRunSummary[]> {
  if (!hasSupabaseConfig()) {
    return [];
  }

  try {
    const supabase = hasSupabaseServiceRole()
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("sync_runs")
      .select("id, connection_id, status, started_at, completed_at, details, trigger_source, retry_count, failure_reason, next_retry_at, actor_email")
      .order("started_at", { ascending: false })
      .limit(10);

    if (error) {
      throw error;
    }

    return (data ?? []).map((row) => mapSyncRun(row as DbSyncRunRow));
  } catch {
    return [];
  }
}

async function listPlatformNotifications(): Promise<PlatformNotification[]> {
  if (!hasSupabaseConfig()) {
    return [];
  }

  try {
    const supabase = hasSupabaseServiceRole()
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("platform_notifications")
      .select("id, severity, title, message, source_type, source_key, acknowledged_at, created_at")
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      throw error;
    }

    return (data ?? []).map((row) => mapPlatformNotification(row as DbPlatformNotificationRow));
  } catch {
    return [];
  }
}

async function recordAdminAuditLog(input: {
  actorEmail: string | null;
  actionType: string;
  targetType: string;
  targetKey: string;
  summary: string;
  details?: Record<string, unknown>;
}) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return;
  }

  try {
    const supabase = createSupabaseAdminClient();
    await supabase.from("admin_audit_logs").insert({
      actor_email: input.actorEmail,
      action_type: input.actionType,
      target_type: input.targetType,
      target_key: input.targetKey,
      summary: input.summary,
      details_json: input.details ?? {}
    });
  } catch {
    // Intentionally best-effort so admin actions are not blocked by audit storage.
  }
}

async function upsertPlatformNotification(input: {
  severity: "info" | "warning" | "critical";
  title: string;
  message: string;
  sourceType: "connector" | "feature" | "environment" | "platform";
  sourceKey: string;
}) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return;
  }

  try {
    const supabase = createSupabaseAdminClient();
    await supabase.from("platform_notifications").upsert(
      {
        severity: input.severity,
        title: input.title,
        message: input.message,
        source_type: input.sourceType,
        source_key: input.sourceKey,
        acknowledged_at: null
      },
      {
        onConflict: "source_type,source_key,title"
      }
    );
  } catch {
    // Best-effort notification generation.
  }
}

export async function getPlatformAdminDashboardData(): Promise<PlatformAdminDashboardData> {
  const [
    settings,
    featureRuntimeStates,
    healthSnapshots,
    auditLogs,
    integrationConnections,
    syncRuns,
    notifications,
    fileEntries
  ] = await Promise.all([
    listPlatformSettings(),
    listFeatureRuntimeStates(),
    listPlatformHealthSnapshots(),
    listAdminAuditLogs(),
    listIntegrationConnections(),
    listSyncRuns(),
    listPlatformNotifications(),
    readManagedEnvironmentFile()
  ]);

  const envVariables = managedEnvironmentVariables.map((descriptor) =>
    getManagedEnvironmentVariableState(descriptor, fileEntries)
  );
  const environmentProviders: EnvironmentProviderStatus[] = environmentManagementAdapters.map(
    (adapter) => adapter.getStatus()
  );

  return {
    source: hasSupabaseConfig() ? "supabase" : "development",
    features: featureRegistry,
    connectors: connectorRegistry,
    settings,
    featureRuntimeStates,
    healthSnapshots,
    auditLogs,
    integrationConnections,
    syncRuns,
    notifications,
    environmentProviders,
    managedEnvironmentVariables: envVariables,
    healthItems: getPlatformHealthItems(
      envVariables,
      integrationConnections,
      syncRuns,
      featureRuntimeStates,
      healthSnapshots
    )
  };
}

export async function saveFeatureRuntimeState(input: {
  featureId: string;
  rolloutState: "enabled" | "limited" | "disabled";
  provisioningOverride?: "ready" | "setup_required" | "in_progress" | "";
  notes?: string;
  actorEmail?: string | null;
}) {
  const parsed = featureRuntimeStateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the feature runtime state values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving feature runtime state."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("feature_runtime_state").upsert(
    {
      feature_id: parsed.data.featureId,
      rollout_state: parsed.data.rolloutState,
      provisioning_override: parsed.data.provisioningOverride || null,
      notes: parsed.data.notes || null
    },
    {
      onConflict: "feature_id"
    }
  );

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  await recordAdminAuditLog({
    actorEmail: input.actorEmail ?? null,
    actionType: "feature_runtime_state.upsert",
    targetType: "feature",
    targetKey: parsed.data.featureId,
    summary: `Updated runtime state for ${parsed.data.featureId}.`,
    details: {
      rolloutState: parsed.data.rolloutState,
      provisioningOverride: parsed.data.provisioningOverride || null
    }
  });

  return {
    ok: true as const,
    message: `Saved runtime state for ${parsed.data.featureId}.`
  };
}

export async function savePlatformHealthSnapshot(input: {
  actorEmail?: string | null;
}) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before persisting platform health snapshots."
    };
  }

  const dashboard = await getPlatformAdminDashboardData();
  const supabase = createSupabaseAdminClient();
  const rows = dashboard.healthItems.map((item) => ({
    subject_type: item.category,
    subject_key: item.key,
    status: item.status,
    summary: item.summary,
    details_json: {}
  }));

  const { error } = await supabase.from("platform_health_checks").upsert(rows, {
    onConflict: "subject_type,subject_key"
  });

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  for (const item of dashboard.healthItems.filter(
    (entry) => entry.status === "degraded" || entry.status === "setup_required"
  )) {
    await upsertPlatformNotification({
      severity: item.status === "degraded" ? "warning" : "critical",
      title: `${item.label} needs attention`,
      message: item.summary,
      sourceType: item.category,
      sourceKey: item.key
    });
  }

  await recordAdminAuditLog({
    actorEmail: input.actorEmail ?? null,
    actionType: "platform_health.snapshot",
    targetType: "platform",
    targetKey: "health",
    summary: `Persisted ${rows.length} platform health snapshots.`
  });

  return {
    ok: true as const,
    message: `Saved ${rows.length} platform health snapshots.`
  };
}

export async function saveIntegrationConnection(input: {
  providerKey: string;
  displayName: string;
  status: string;
  config?: string;
  actorEmail?: string | null;
}) {
  const parsed = integrationConnectionSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the integration connection values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving integration connections."
    };
  }

  let parsedConfig: Record<string, unknown> = {};

  if (parsed.data.config?.trim()) {
    try {
      parsedConfig = JSON.parse(parsed.data.config) as Record<string, unknown>;
    } catch {
      return {
        ok: false as const,
        message: "Connection config must be valid JSON."
      };
    }
  }

  const supabase = createSupabaseAdminClient();
  const adapter = getConnectorAdapter(parsed.data.providerKey);
  const readiness = adapter ? await adapter.getReadiness() : null;
  const { error } = await supabase.from("integration_connections").upsert(
    {
      provider_key: parsed.data.providerKey,
      display_name: parsed.data.displayName,
      status: readiness && !readiness.ready ? "setup_required" : parsed.data.status,
      config: {
        ...parsedConfig,
        readinessSummary: readiness?.summary ?? null,
        missing: readiness?.missing ?? []
      }
    },
    {
      onConflict: "provider_key"
    }
  );

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  if (readiness && !readiness.ready) {
    await upsertPlatformNotification({
      severity: "warning",
      title: `${parsed.data.providerKey} connector is not ready`,
      message: readiness.summary,
      sourceType: "connector",
      sourceKey: parsed.data.providerKey
    });
  }

  await recordAdminAuditLog({
    actorEmail: input.actorEmail ?? null,
    actionType: "integration_connection.upsert",
    targetType: "integration_connection",
    targetKey: parsed.data.providerKey,
    summary: `Updated integration connection ${parsed.data.providerKey}.`
  });

  return {
    ok: true as const,
    message: `Saved integration connection ${parsed.data.providerKey}.`
  };
}

export async function createSyncRunAction(input: {
  connectionId: string;
  action: "run_now" | "retry" | "acknowledge";
  actorEmail?: string | null;
}) {
  const parsed = syncRunActionSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the sync action and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before creating sync actions."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { data: connectionData, error: connectionError } = await supabase
    .from("integration_connections")
    .select("id, provider_key, display_name, status, config, created_at")
    .eq("id", parsed.data.connectionId)
    .maybeSingle();

  if (connectionError || !connectionData) {
    return {
      ok: false as const,
      message: connectionError?.message ?? "Integration connection not found."
    };
  }
  const connection = mapIntegrationConnection(connectionData as DbIntegrationConnectionRow);
  const adapter = getConnectorAdapter(connection.providerKey);
  const nowIso = new Date().toISOString();
  const requestedStatus =
    parsed.data.action === "acknowledge"
      ? "acknowledged"
      : parsed.data.action === "retry"
        ? "retrying"
        : "running";
  const retryCount = parsed.data.action === "retry" ? 1 : 0;
  const nextRetryAt =
    parsed.data.action === "retry"
      ? new Date(Date.now() + 15 * 60 * 1000).toISOString()
      : null;

  const { data: insertedRun, error: insertError } = await supabase
    .from("sync_runs")
    .insert({
      connection_id: parsed.data.connectionId,
      status: requestedStatus,
      started_at: nowIso,
      trigger_source: parsed.data.action === "run_now" ? "manual" : parsed.data.action,
      retry_count: retryCount,
      next_retry_at: nextRetryAt,
      actor_email: input.actorEmail ?? null,
      details: {
        requestedAction: parsed.data.action,
        providerKey: connection.providerKey
      }
    })
    .select("id")
    .single();

  if (insertError) {
    return {
      ok: false as const,
      message: insertError.message
    };
  }

  let executionSummary = `${parsed.data.action.replaceAll("_", " ")} recorded for ${connection.displayName}.`;
  let executionStatus: "completed" | "failed" | "planned" = "planned";
  let failureReason: string | null = null;
  let executionDetails: Record<string, unknown> = {
    requestedAction: parsed.data.action,
    providerKey: connection.providerKey
  };

  if (adapter && parsed.data.action !== "acknowledge") {
    const result = await adapter.execute("health_check");
    executionSummary = result.summary;
    executionStatus = result.status;
    failureReason = result.ok ? null : result.summary;
    executionDetails = {
      ...executionDetails,
      ...(result.details ?? {})
    };
  } else if (!adapter && parsed.data.action !== "acknowledge") {
    executionSummary = `No adapter is registered for ${connection.providerKey}.`;
    executionStatus = "failed";
    failureReason = executionSummary;
  } else {
    executionStatus = "completed";
    executionSummary = `Acknowledged runtime issue for ${connection.displayName}.`;
  }

  await supabase
    .from("sync_runs")
    .update({
      status: executionStatus,
      completed_at: new Date().toISOString(),
      failure_reason: failureReason,
      details: executionDetails
    })
    .eq("id", insertedRun.id);

  await supabase
    .from("integration_connections")
    .update({
      status:
        executionStatus === "completed"
          ? "ready"
          : executionStatus === "planned"
            ? "planned"
            : "error"
    })
    .eq("id", parsed.data.connectionId);

  if (failureReason) {
    await upsertPlatformNotification({
      severity: "critical",
      title: `${connection.displayName} sync failed`,
      message: failureReason,
      sourceType: "connector",
      sourceKey: connection.providerKey
    });
  }

  await recordAdminAuditLog({
    actorEmail: input.actorEmail ?? null,
    actionType: `sync_run.${parsed.data.action}`,
    targetType: "sync_run",
    targetKey: parsed.data.connectionId,
    summary: `Queued ${parsed.data.action.replaceAll("_", " ")} for integration connection ${parsed.data.connectionId}.`
  });

  return {
    ok: executionStatus !== "failed",
    message: executionSummary
  };
}

export async function savePlatformSetting(input: {
  key: string;
  value: string;
  scope?: string;
  description?: string;
  actorEmail?: string | null;
}) {
  const parsed = platformSettingSchema.safeParse({
    key: input.key,
    value: input.value,
    scope: input.scope ?? "global",
    description: input.description
  });

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the platform setting values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving platform settings."
    };
  }

  const supabase = createSupabaseAdminClient();
  let parsedValue: unknown = parsed.data.value;

  try {
    parsedValue = JSON.parse(parsed.data.value);
  } catch {
    parsedValue = parsed.data.value;
  }

  const { error } = await supabase.from("platform_settings").upsert(
    {
      key: parsed.data.key,
      value_json: parsedValue,
      scope: parsed.data.scope,
      description: parsed.data.description || null
    },
    {
      onConflict: "key,scope"
    }
  );

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  await recordAdminAuditLog({
    actorEmail: input.actorEmail ?? null,
    actionType: "platform_setting.upsert",
    targetType: "platform_setting",
    targetKey: `${parsed.data.scope}:${parsed.data.key}`,
    summary: `Updated platform setting ${parsed.data.key}.`,
    details: {
      scope: parsed.data.scope
    }
  });

  return {
    ok: true as const,
    message: `Saved platform setting ${parsed.data.key}.`
  };
}

export async function updateManagedEnvironmentVariable(input: {
  key: string;
  value: string;
  target?: "development";
  actorEmail?: string | null;
}) {
  const parsed = environmentVariableUpdateSchema.safeParse({
    key: input.key,
    value: input.value,
    target: input.target ?? "development"
  });

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the environment value and try again."
    };
  }

  const descriptor = managedEnvironmentVariables.find((entry) => entry.key === parsed.data.key);

  if (!descriptor) {
    return {
      ok: false as const,
      message: "This environment variable is not managed by the admin console."
    };
  }

  if (!descriptor.editable || descriptor.provider !== "local_file") {
    return {
      ok: false as const,
      message: "This variable is reserved for a future provider-backed adapter and cannot be edited here yet."
    };
  }

  const fileEntries = await readManagedEnvironmentFile();

  if (parsed.data.value.trim()) {
    fileEntries.set(parsed.data.key, parsed.data.value);
  } else {
    fileEntries.delete(parsed.data.key);
  }

  await writeManagedEnvironmentFile(fileEntries);

  await recordAdminAuditLog({
    actorEmail: input.actorEmail ?? null,
    actionType: "environment_variable.update",
    targetType: "environment_variable",
    targetKey: parsed.data.key,
    summary: parsed.data.value.trim()
      ? `Updated ${parsed.data.key} in .env.local.`
      : `Removed ${parsed.data.key} from .env.local.`,
    details: {
      provider: descriptor.provider,
      target: parsed.data.target,
      secret: descriptor.kind === "secret"
    }
  });

  return {
    ok: true as const,
    message: `${parsed.data.key} was ${parsed.data.value.trim() ? "written to" : "removed from"} .env.local. Restart the app to load the new runtime value.`
  };
}

export async function updateRemoteEnvironmentVariable(input: {
  key: string;
  value: string;
  environment: "preview" | "production" | "development";
  kind?: "secret" | "plain";
  actorEmail?: string | null;
}) {
  const parsed = remoteEnvironmentVariableSchema.safeParse({
    key: input.key,
    value: input.value,
    environment: input.environment,
    kind: input.kind ?? "secret"
  });

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the remote environment value and try again."
    };
  }

  const adapter = getConnectorAdapter("vercel");

  if (!adapter) {
    return {
      ok: false as const,
      message: "The Vercel connector adapter is not registered."
    };
  }

  const result = await adapter.execute("upsert_environment_variable", {
    key: parsed.data.key,
    value: parsed.data.value,
    environment: parsed.data.environment,
    kind: parsed.data.kind
  });

  await recordAdminAuditLog({
    actorEmail: input.actorEmail ?? null,
    actionType: "environment_variable.remote_upsert",
    targetType: "environment_variable",
    targetKey: `${parsed.data.environment}:${parsed.data.key}`,
    summary: result.summary,
    details: {
      provider: "vercel",
      kind: parsed.data.kind
    }
  });

  if (!result.ok) {
    await upsertPlatformNotification({
      severity: "warning",
      title: `${parsed.data.key} remote update requires attention`,
      message: result.summary,
      sourceType: "environment",
      sourceKey: parsed.data.key
    });
  }

  return {
    ok: result.ok,
    message: result.summary
  };
}
