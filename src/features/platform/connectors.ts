import { auth } from "@/lib/auth";
import { getMicrosoftGraphSummary } from "@/lib/microsoft-graph";
import { env } from "@/config/env";

export type ConnectorOperationName =
  | "health_check"
  | "list_mail"
  | "list_calendar"
  | "upsert_environment_variable"
  | "repository_summary"
  | "job_board_status";

export type ConnectorReadiness = {
  ready: boolean;
  summary: string;
  missing: string[];
};

export type ConnectorHealthSummary = {
  status: "healthy" | "degraded" | "planned";
  summary: string;
};

export type ConnectorExecutionResult = {
  ok: boolean;
  status: "completed" | "failed" | "planned";
  summary: string;
  details?: Record<string, unknown>;
};

export type ConnectorAdapter = {
  key: string;
  label: string;
  supportedOperations: ConnectorOperationName[];
  getReadiness(): Promise<ConnectorReadiness>;
  getHealthSummary(): Promise<ConnectorHealthSummary>;
  execute(
    operation: ConnectorOperationName,
    input?: Record<string, unknown>
  ): Promise<ConnectorExecutionResult>;
};

async function fetchJson<T>(url: string, init: RequestInit) {
  const response = await fetch(url, init);
  const text = await response.text();

  if (!response.ok) {
    throw new Error(text || `${response.status} ${response.statusText}`);
  }

  return (text ? JSON.parse(text) : {}) as T;
}

const vercelAdapter: ConnectorAdapter = {
  key: "vercel",
  label: "Vercel",
  supportedOperations: ["health_check", "upsert_environment_variable"],
  async getReadiness() {
    const missing = [
      !env.VERCEL_TOKEN ? "VERCEL_TOKEN" : null,
      !env.VERCEL_PROJECT_ID ? "VERCEL_PROJECT_ID" : null,
      !env.VERCEL_TEAM_ID ? "VERCEL_TEAM_ID" : null
    ].filter((value): value is string => Boolean(value));

    return {
      ready: missing.length === 0,
      summary:
        missing.length === 0
          ? "Vercel remote environment management is configured."
          : "Vercel adapter is missing required credentials.",
      missing
    };
  },
  async getHealthSummary() {
    const readiness = await this.getReadiness();

    return {
      status: readiness.ready ? "healthy" : "planned",
      summary: readiness.summary
    };
  },
  async execute(operation, input) {
    if (operation !== "health_check" && operation !== "upsert_environment_variable") {
      return {
        ok: false,
        status: "failed",
        summary: `Operation ${operation} is not supported by the Vercel adapter.`
      };
    }

    const readiness = await this.getReadiness();

    if (!readiness.ready) {
      return {
        ok: false,
        status: "planned",
        summary: readiness.summary,
        details: {
          missing: readiness.missing
        }
      };
    }

    if (operation === "health_check") {
      return {
        ok: true,
        status: "completed",
        summary: "Vercel adapter credentials are present and ready for remote env operations."
      };
    }

    const key = String(input?.key ?? "");
    const value = String(input?.value ?? "");
    const environment = Array.isArray(input?.environment)
      ? input?.environment
      : [String(input?.environment ?? "development")];
    const type = input?.kind === "secret" ? "encrypted" : "plain";

    if (!key || !value) {
      return {
        ok: false,
        status: "failed",
        summary: "A key and value are required for Vercel environment updates."
      };
    }

    try {
      const payload = {
        key,
        value,
        type,
        target: environment,
        gitBranch: null
      };
      const query = new URLSearchParams({
        projectId: env.VERCEL_PROJECT_ID!,
        teamId: env.VERCEL_TEAM_ID!
      });

      await fetchJson(
        `https://api.vercel.com/v10/projects/${env.VERCEL_PROJECT_ID}/env?${query.toString()}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.VERCEL_TOKEN}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        }
      );

      return {
        ok: true,
        status: "completed",
        summary: `Remote Vercel environment value ${key} was submitted for ${environment.join(", ")}.`,
        details: {
          environment
        }
      };
    } catch (error) {
      return {
        ok: false,
        status: "failed",
        summary: error instanceof Error ? error.message : "Vercel environment update failed."
      };
    }
  }
};

const microsoftGraphAdapter: ConnectorAdapter = {
  key: "microsoft-graph",
  label: "Microsoft Graph",
  supportedOperations: ["health_check", "list_mail", "list_calendar"],
  async getReadiness() {
    const session = await auth();
    const accessToken = session?.accessToken;
    const missing = [
      !getMicrosoftGraphSummary().mailEnabled ? "microsoft-graph-registry" : null,
      !accessToken ? "Microsoft access token" : null
    ].filter((value): value is string => Boolean(value));

    return {
      ready: missing.length === 0,
      summary:
        missing.length === 0
          ? "Microsoft Graph is ready for delegated mail and calendar reads."
          : "Microsoft Graph requires authenticated delegated access before live operations can run.",
      missing
    };
  },
  async getHealthSummary() {
    const readiness = await this.getReadiness();

    return {
      status: readiness.ready ? "healthy" : "planned",
      summary: readiness.summary
    };
  },
  async execute(operation) {
    const session = await auth();
    const accessToken = session?.accessToken;
    const readiness = await this.getReadiness();

    if (!readiness.ready || !accessToken) {
      return {
        ok: false,
        status: "planned",
        summary: readiness.summary,
        details: {
          missing: readiness.missing
        }
      };
    }

    if (operation === "health_check") {
      return {
        ok: true,
        status: "completed",
        summary: "Microsoft Graph delegated access is available for this session."
      };
    }

    try {
      if (operation === "list_mail") {
        const result = await fetchJson<{
          value: Array<{ subject: string; receivedDateTime: string; from?: { emailAddress?: { name?: string } } }>;
        }>("https://graph.microsoft.com/v1.0/me/messages?$top=5&$select=subject,receivedDateTime,from", {
          headers: {
            Authorization: `Bearer ${accessToken}`
          }
        });

        return {
          ok: true,
          status: "completed",
          summary: `Retrieved ${result.value.length} inbox messages from Microsoft Graph.`,
          details: {
            messages: result.value
          }
        };
      }

      if (operation === "list_calendar") {
        const result = await fetchJson<{
          value: Array<{ subject: string; start?: { dateTime?: string }; end?: { dateTime?: string } }>;
        }>("https://graph.microsoft.com/v1.0/me/events?$top=5&$select=subject,start,end", {
          headers: {
            Authorization: `Bearer ${accessToken}`
          }
        });

        return {
          ok: true,
          status: "completed",
          summary: `Retrieved ${result.value.length} calendar events from Microsoft Graph.`,
          details: {
            events: result.value
          }
        };
      }

      return {
        ok: false,
        status: "failed",
        summary: `Operation ${operation} is not supported by the Microsoft Graph adapter.`
      };
    } catch (error) {
      return {
        ok: false,
        status: "failed",
        summary: error instanceof Error ? error.message : "Microsoft Graph request failed."
      };
    }
  }
};

const githubAdapter: ConnectorAdapter = {
  key: "github",
  label: "GitHub",
  supportedOperations: ["health_check", "repository_summary"],
  async getReadiness() {
    const missing = [
      !env.GITHUB_TOKEN ? "GITHUB_TOKEN" : null,
      !env.GITHUB_REPOSITORY ? "GITHUB_REPOSITORY" : null
    ].filter((value): value is string => Boolean(value));

    return {
      ready: missing.length === 0,
      summary:
        missing.length === 0
          ? "GitHub adapter is ready for repository operations."
          : "GitHub adapter requires a token and repository reference.",
      missing
    };
  },
  async getHealthSummary() {
    const readiness = await this.getReadiness();

    return {
      status: readiness.ready ? "healthy" : "planned",
      summary: readiness.summary
    };
  },
  async execute(operation) {
    const readiness = await this.getReadiness();

    if (!readiness.ready) {
      return {
        ok: false,
        status: "planned",
        summary: readiness.summary,
        details: {
          missing: readiness.missing
        }
      };
    }

    if (operation === "health_check") {
      return {
        ok: true,
        status: "completed",
        summary: "GitHub adapter credentials are configured."
      };
    }

    if (operation !== "repository_summary") {
      return {
        ok: false,
        status: "failed",
        summary: `Operation ${operation} is not supported by the GitHub adapter.`
      };
    }

    try {
      const repo = env.GITHUB_REPOSITORY!;
      const result = await fetchJson<{
        full_name: string;
        default_branch: string;
        private: boolean;
        open_issues_count: number;
      }>(`https://api.github.com/repos/${repo}`, {
        headers: {
          Authorization: `Bearer ${env.GITHUB_TOKEN}`,
          Accept: "application/vnd.github+json"
        }
      });

      return {
        ok: true,
        status: "completed",
        summary: `Retrieved repository summary for ${result.full_name}.`,
        details: result as Record<string, unknown>
      };
    } catch (error) {
      return {
        ok: false,
        status: "failed",
        summary: error instanceof Error ? error.message : "GitHub request failed."
      };
    }
  }
};

const jobBoardNetworkAdapter: ConnectorAdapter = {
  key: "job-board-network",
  label: "Job Board Network",
  supportedOperations: ["health_check", "job_board_status"],
  async getReadiness() {
    return {
      ready: true,
      summary: "Job board network adapter is available for platform-managed board workflows.",
      missing: []
    };
  },
  async getHealthSummary() {
    return {
      status: "planned",
      summary: "LinkedIn and Dice publishing is modeled in-platform, but external provider APIs are not yet configured."
    };
  },
  async execute(operation) {
    if (operation === "health_check") {
      return {
        ok: true,
        status: "completed",
        summary: "Job board adapter is present and ready for ATS-managed publishing state."
      };
    }

    return {
      ok: true,
      status: "planned",
      summary: "External job board ingestion remains a future adapter-backed enhancement."
    };
  }
};

export const connectorAdapters: Record<string, ConnectorAdapter> = {
  vercel: vercelAdapter,
  "microsoft-graph": microsoftGraphAdapter,
  github: githubAdapter,
  "job-board-network": jobBoardNetworkAdapter
};

export function getConnectorAdapter(key: string) {
  return connectorAdapters[key];
}
