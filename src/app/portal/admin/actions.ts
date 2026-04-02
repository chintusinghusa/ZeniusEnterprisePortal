"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { hasFeatureAccess } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import {
  createSyncRunAction,
  savePlatformSetting,
  saveFeatureRuntimeState,
  saveIntegrationConnection,
  savePlatformHealthSnapshot,
  updateRemoteEnvironmentVariable,
  updateManagedEnvironmentVariable
} from "@/features/platform/data";

function redirectWithResult(result: { ok: boolean; message: string }) {
  const params = new URLSearchParams({
    status: result.ok ? "success" : "error",
    message: result.message
  });

  revalidatePath("/portal/admin");
  redirect(`/portal/admin?${params.toString()}` as never);
}

async function ensureAdminAccess() {
  const userContext = await getPortalUserContext();

  if (!hasFeatureAccess(userContext.capabilities, "admin-console")) {
    return {
      error: {
        ok: false as const,
        message: "Admin Console access is required for this action."
      },
      userContext
    };
  }

  return { error: null, userContext };
}

export async function savePlatformSettingAction(formData: FormData) {
  const { error, userContext } = await ensureAdminAccess();

  if (error) {
    redirectWithResult(error);
  }

  const result = await savePlatformSetting({
    key: String(formData.get("key") ?? ""),
    value: String(formData.get("value") ?? ""),
    scope: String(formData.get("scope") ?? "global"),
    description: String(formData.get("description") ?? ""),
    actorEmail: userContext.email
  });

  redirectWithResult(result);
}

export async function updateManagedEnvironmentVariableAction(formData: FormData) {
  const { error, userContext } = await ensureAdminAccess();

  if (error) {
    redirectWithResult(error);
  }

  const result = await updateManagedEnvironmentVariable({
    key: String(formData.get("key") ?? ""),
    value: String(formData.get("value") ?? ""),
    target: "development",
    actorEmail: userContext.email
  });

  redirectWithResult(result);
}

export async function updateRemoteEnvironmentVariableAction(formData: FormData) {
  const { error, userContext } = await ensureAdminAccess();

  if (error) {
    redirectWithResult(error);
  }

  const result = await updateRemoteEnvironmentVariable({
    key: String(formData.get("key") ?? ""),
    value: String(formData.get("value") ?? ""),
    environment: String(formData.get("environment") ?? "preview") as
      | "preview"
      | "production"
      | "development",
    kind: String(formData.get("kind") ?? "secret") as "secret" | "plain",
    actorEmail: userContext.email
  });

  redirectWithResult(result);
}

export async function saveFeatureRuntimeStateAction(formData: FormData) {
  const { error, userContext } = await ensureAdminAccess();

  if (error) {
    redirectWithResult(error);
  }

  const result = await saveFeatureRuntimeState({
    featureId: String(formData.get("featureId") ?? ""),
    rolloutState: String(formData.get("rolloutState") ?? "") as "enabled" | "limited" | "disabled",
    provisioningOverride: String(formData.get("provisioningOverride") ?? "") as
      | "ready"
      | "setup_required"
      | "in_progress"
      | "",
    notes: String(formData.get("notes") ?? ""),
    actorEmail: userContext.email
  });

  redirectWithResult(result);
}

export async function savePlatformHealthSnapshotAction() {
  const { error, userContext } = await ensureAdminAccess();

  if (error) {
    redirectWithResult(error);
  }

  const result = await savePlatformHealthSnapshot({
    actorEmail: userContext.email
  });

  redirectWithResult(result);
}

export async function saveIntegrationConnectionAction(formData: FormData) {
  const { error, userContext } = await ensureAdminAccess();

  if (error) {
    redirectWithResult(error);
  }

  const result = await saveIntegrationConnection({
    providerKey: String(formData.get("providerKey") ?? ""),
    displayName: String(formData.get("displayName") ?? ""),
    status: String(formData.get("status") ?? ""),
    config: String(formData.get("config") ?? ""),
    actorEmail: userContext.email
  });

  redirectWithResult(result);
}

export async function createSyncRunActionAction(formData: FormData) {
  const { error, userContext } = await ensureAdminAccess();

  if (error) {
    redirectWithResult(error);
  }

  const result = await createSyncRunAction({
    connectionId: String(formData.get("connectionId") ?? ""),
    action: String(formData.get("action") ?? "") as "run_now" | "retry" | "acknowledge",
    actorEmail: userContext.email
  });

  redirectWithResult(result);
}
