import { env } from "@/config/env";

import type { EnvironmentProviderStatus } from "./types";

export type EnvironmentManagementAdapter = {
  provider: "local_file" | "vercel";
  label: string;
  supportsRead: boolean;
  supportsWrite: boolean;
  getStatus(): EnvironmentProviderStatus;
};

const localFileAdapter: EnvironmentManagementAdapter = {
  provider: "local_file",
  label: "Local .env.local",
  supportsRead: true,
  supportsWrite: true,
  getStatus() {
    return {
      provider: "local_file",
      label: this.label,
      status: "ready",
      supportsRead: this.supportsRead,
      supportsWrite: this.supportsWrite,
      summary: "Local development environment values can be read and updated through .env.local."
    };
  }
};

const vercelAdapter: EnvironmentManagementAdapter = {
  provider: "vercel",
  label: "Vercel Environment Adapter",
  supportsRead: false,
  supportsWrite: false,
  getStatus() {
    const configured = Boolean(env.VERCEL_TOKEN && env.VERCEL_PROJECT_ID && env.VERCEL_TEAM_ID);

    return {
      provider: "vercel",
      label: this.label,
      status: configured ? "planned" : "misconfigured",
      supportsRead: this.supportsRead,
      supportsWrite: this.supportsWrite,
      summary: configured
        ? "Adapter boundary is configured, but remote secret management is not yet connected in this environment."
        : "Set VERCEL_TOKEN, VERCEL_PROJECT_ID, and VERCEL_TEAM_ID to prepare the future provider-backed secret adapter."
    };
  }
};

export const environmentManagementAdapters: EnvironmentManagementAdapter[] = [
  localFileAdapter,
  vercelAdapter
];
