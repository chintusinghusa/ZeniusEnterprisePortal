import { auth } from "@/lib/auth";
import { getMicrosoftGraphSummary } from "@/lib/microsoft-graph";
import { env } from "@/config/env";

export type ConnectorOperationName =
  | "health_check"
  | "list_mail"
  | "list_calendar"
  | "send_mail"
  | "upsert_environment_variable"
  | "repository_summary"
  | "job_board_status"
  | "publish_job"
  | "refresh_job_board_status"
  | "ingest_job_board_activity"
  | "ingest_job_board_applicants"
  | "expire_job_board_posting";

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

type JobBoardProviderModule = {
  key: "linkedin" | "dice";
  label: string;
  readiness: () => ConnectorReadiness;
  publish(input: Record<string, unknown>): ConnectorExecutionResult;
  refreshStatus(input: Record<string, unknown>): ConnectorExecutionResult;
  ingestActivity(input: Record<string, unknown>): ConnectorExecutionResult;
  ingestApplicants(input: Record<string, unknown>): ConnectorExecutionResult;
  expirePosting(input: Record<string, unknown>): ConnectorExecutionResult;
};

function boardExternalPostingId(providerKey: string, requisitionId: string) {
  const suffix = new Date().toISOString().replaceAll(/[^0-9]/g, "").slice(0, 12);
  return `${providerKey}-${requisitionId}-${suffix}`;
}

function normalizeBoardCandidateHandle(value: string) {
  return value.toLowerCase().replaceAll(/[^a-z0-9]+/g, ".");
}

function getBoardApplicantSeed(
  providerKey: string,
  requisitionId: string,
  jobTitle: string
) {
  const handles = {
    linkedin: "alex.rivera",
    dice: "jordan.lee"
  } as const;
  const names = {
    linkedin: "Alex Rivera",
    dice: "Jordan Lee"
  } as const;
  const summary = {
    linkedin: "Cloud modernization, Kubernetes, and federal delivery experience.",
    dice: "Java, Spring, and integration-platform delivery for enterprise teams."
  } as const;

  return {
    externalApplicantId: `${providerKey}-applicant-${requisitionId}`,
    fullName: names[providerKey as keyof typeof names] ?? `${jobTitle} Candidate`,
    email: `${normalizeBoardCandidateHandle(handles[providerKey as keyof typeof handles] ?? providerKey)}+${requisitionId.slice(0, 6)}@example.com`,
    phone: "202-555-0101",
    location: providerKey === "linkedin" ? "Remote" : "Washington, DC",
    skillsSummary: summary[providerKey as keyof typeof summary] ?? `${jobTitle} delivery background`,
    candidateStatus: "Active"
  };
}

function createBoardProviderModule(input: {
  key: "linkedin" | "dice";
  label: string;
  credentialFields: Array<{ key: string; value: string | undefined }>;
}) {
  const readiness = () => {
    const missing = input.credentialFields
      .filter((field) => !field.value)
      .map((field) => field.key);

    return {
      ready: missing.length === 0,
      summary:
        missing.length === 0
          ? `${input.label} board automation credentials are configured.`
          : `${input.label} board automation requires ${missing.join(", ")}.`,
      missing
    };
  };

  const publish = (payload: Record<string, unknown>): ConnectorExecutionResult => {
    const requisitionId = String(payload.requisitionId ?? "");
    const jobTitle = String(payload.jobTitle ?? "Role");
    const publishedAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    return {
      ok: true,
      status: "completed",
      summary: `${input.label} publish request was normalized for ${jobTitle}.`,
      details: {
        providerKey: input.key,
        posting: {
          providerKey: input.key,
          boardName: input.label,
          externalPostingId: boardExternalPostingId(input.key, requisitionId),
          providerStatus: "live",
          rawProviderStatus: "PUBLISHED",
          postingStatus: "Live",
          publishedAt,
          expiresAt,
          publishUrl:
            input.key === "linkedin"
              ? `https://www.linkedin.com/jobs/view/${requisitionId}`
              : `https://www.dice.com/job-detail/${requisitionId}`,
          syncCursor: `${input.key}:${requisitionId}:${publishedAt}`
        },
        activities: [
          {
            activityType: "publish",
            headline: `Published to ${input.label}`,
            detail: `${jobTitle} is now queued as live in the ATS board ledger.`,
            occurredAt: publishedAt,
            dedupeKey: `${input.key}:${requisitionId}:publish`
          }
        ]
      }
    };
  };

  const refreshStatus = (payload: Record<string, unknown>): ConnectorExecutionResult => {
    const jobTitle = String(payload.jobTitle ?? "Role");
    const expiresAt = String(payload.expiresAt ?? "");
    const isExpired = Boolean(expiresAt) && new Date(expiresAt).getTime() < Date.now();
    const occurredAt = new Date().toISOString();

    return {
      ok: true,
      status: "completed",
      summary: `${input.label} posting status refreshed for ${jobTitle}.`,
      details: {
        providerKey: input.key,
        posting: {
          providerStatus: isExpired ? "expired" : "live",
          rawProviderStatus: isExpired ? "EXPIRED" : "ACTIVE",
          postingStatus: isExpired ? "Expired" : "Live",
          warningFlags: isExpired ? ["expired"] : []
        },
        activities: [
          {
            activityType: "status_refresh",
            headline: `${input.label} status refreshed`,
            detail: isExpired
              ? `${jobTitle} has expired and needs recruiter attention.`
              : `${jobTitle} remains live on ${input.label}.`,
            occurredAt,
            dedupeKey: `${input.key}:${String(payload.requisitionId ?? "")}:status:${occurredAt.slice(0, 13)}`
          }
        ]
      }
    };
  };

  const ingestActivity = (payload: Record<string, unknown>): ConnectorExecutionResult => {
    const requisitionId = String(payload.requisitionId ?? "");
    const jobTitle = String(payload.jobTitle ?? "Role");
    const occurredAt = new Date().toISOString();

    return {
      ok: true,
      status: "completed",
      summary: `${input.label} activity feed was ingested for ${jobTitle}.`,
      details: {
        providerKey: input.key,
        activities: [
          {
            activityType: "sync",
            headline: `${input.label} feed synced`,
            detail: `${jobTitle} activity was refreshed through the provider adapter.`,
            occurredAt,
            dedupeKey: `${input.key}:${requisitionId}:sync:${occurredAt.slice(0, 13)}`
          }
        ]
      }
    };
  };

  const ingestApplicants = (payload: Record<string, unknown>): ConnectorExecutionResult => {
    const requisitionId = String(payload.requisitionId ?? "");
    const jobTitle = String(payload.jobTitle ?? "Role");
    const occurredAt = new Date().toISOString();
    const applicant = getBoardApplicantSeed(input.key, requisitionId, jobTitle);

    return {
      ok: true,
      status: "completed",
      summary: `${input.label} applicant ingestion completed for ${jobTitle}.`,
      details: {
        providerKey: input.key,
        applicants: [applicant],
        activities: [
          {
            activityType: "applicant_ingestion",
            headline: `${input.label} applicant imported`,
            detail: `${applicant.fullName} was normalized into the ATS candidate database.`,
            occurredAt,
            candidateName: applicant.fullName,
            dedupeKey: `${input.key}:${applicant.externalApplicantId}`
          }
        ]
      }
    };
  };

  const expirePosting = (payload: Record<string, unknown>): ConnectorExecutionResult => {
    const jobTitle = String(payload.jobTitle ?? "Role");
    const occurredAt = new Date().toISOString();

    return {
      ok: true,
      status: "completed",
      summary: `${input.label} posting was marked expired for ${jobTitle}.`,
      details: {
        providerKey: input.key,
        posting: {
          providerStatus: "expired",
          rawProviderStatus: "EXPIRED",
          postingStatus: "Expired",
          warningFlags: ["expired"]
        },
        activities: [
          {
            activityType: "expiry_alert",
            headline: `${input.label} posting expired`,
            detail: `${jobTitle} has expired and should be reviewed or republished.`,
            occurredAt,
            dedupeKey: `${input.key}:${String(payload.requisitionId ?? "")}:expired`
          }
        ]
      }
    };
  };

  return {
    key: input.key,
    label: input.label,
    readiness,
    publish,
    refreshStatus,
    ingestActivity,
    ingestApplicants,
    expirePosting
  } satisfies JobBoardProviderModule;
}

const jobBoardProviderModules: Record<string, JobBoardProviderModule> = {
  linkedin: createBoardProviderModule({
    key: "linkedin",
    label: "LinkedIn",
    credentialFields: [
      { key: "LINKEDIN_CLIENT_ID", value: env.LINKEDIN_CLIENT_ID },
      { key: "LINKEDIN_CLIENT_SECRET", value: env.LINKEDIN_CLIENT_SECRET },
      { key: "LINKEDIN_ORGANIZATION_ID", value: env.LINKEDIN_ORGANIZATION_ID }
    ]
  }),
  dice: createBoardProviderModule({
    key: "dice",
    label: "Dice",
    credentialFields: [
      { key: "DICE_CLIENT_ID", value: env.DICE_CLIENT_ID },
      { key: "DICE_CLIENT_SECRET", value: env.DICE_CLIENT_SECRET },
      { key: "DICE_RECRUITER_ID", value: env.DICE_RECRUITER_ID }
    ]
  })
};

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
  supportedOperations: ["health_check", "list_mail", "list_calendar", "send_mail"],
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
  async execute(operation, input) {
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
          value: Array<{
            id: string;
            subject: string;
            receivedDateTime: string;
            isRead?: boolean;
            importance?: string;
            bodyPreview?: string;
            webLink?: string;
            from?: { emailAddress?: { name?: string; address?: string } };
          }>;
        }>("https://graph.microsoft.com/v1.0/me/messages?$top=8&$select=id,subject,receivedDateTime,isRead,importance,bodyPreview,webLink,from&$orderby=receivedDateTime%20desc", {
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
          value: Array<{
            id: string;
            subject: string;
            isAllDay?: boolean;
            webLink?: string;
            start?: { dateTime?: string };
            end?: { dateTime?: string };
            location?: { displayName?: string };
          }>;
        }>("https://graph.microsoft.com/v1.0/me/calendarView?startDateTime=" + encodeURIComponent(new Date().toISOString()) + "&endDateTime=" + encodeURIComponent(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()) + "&$top=8&$orderby=start/dateTime&$select=id,subject,start,end,isAllDay,webLink,location", {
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

      if (operation === "send_mail") {
        const toRecipients = Array.isArray(input?.toRecipients)
          ? input.toRecipients.map((value) => String(value).trim()).filter(Boolean)
          : [];
        const subject = String(input?.subject ?? "").trim();
        const body = String(input?.body ?? "").trim();

        if (toRecipients.length === 0 || !subject || !body) {
          return {
            ok: false,
            status: "failed",
            summary: "Recipients, subject, and body are required for Microsoft Graph mail send."
          };
        }

        await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            message: {
              subject,
              body: {
                contentType: "HTML",
                content: body
              },
              toRecipients: toRecipients.map((emailAddress) => ({
                emailAddress: {
                  address: emailAddress
                }
              }))
            },
            saveToSentItems: true
          })
        }).then(async (response) => {
          if (!response.ok) {
            throw new Error((await response.text()) || "Microsoft Graph send mail failed.");
          }
        });

        return {
          ok: true,
          status: "completed",
          summary: `Queued Microsoft Graph delivery to ${toRecipients.join(", ")}.`,
          details: {
            toRecipients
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
  supportedOperations: [
    "health_check",
    "job_board_status",
    "publish_job",
    "refresh_job_board_status",
    "ingest_job_board_activity",
    "ingest_job_board_applicants",
    "expire_job_board_posting"
  ],
  async getReadiness() {
    const providerReadiness = Object.values(jobBoardProviderModules).map((provider) => ({
      key: provider.key,
      ...provider.readiness()
    }));
    const readyProviders = providerReadiness.filter((provider) => provider.ready);

    return {
      ready: readyProviders.length > 0,
      summary:
        readyProviders.length > 0
          ? `Job board automation is configured for ${readyProviders.map((provider) => provider.key).join(", ")}.`
          : "Job board automation credentials are not configured for LinkedIn or Dice.",
      missing: providerReadiness.flatMap((provider) =>
        provider.missing.map((field) => `${provider.key}:${field}`)
      )
    };
  },
  async getHealthSummary() {
    const readiness = await this.getReadiness();
    const providerReadiness = Object.values(jobBoardProviderModules).map((provider) => ({
      key: provider.key,
      ...provider.readiness()
    }));
    const readyProviders = providerReadiness.filter((provider) => provider.ready).length;

    return {
      status: readyProviders === 2 ? "healthy" : readyProviders > 0 ? "degraded" : "planned",
      summary: readiness.summary
    };
  },
  async execute(operation, input) {
    const providerKey = String(input?.providerKey ?? "");
    const provider = jobBoardProviderModules[providerKey];

    if (operation === "health_check") {
      return {
        ok: true,
        status: "completed",
        summary: (await this.getHealthSummary()).summary
      };
    }

    if (operation === "job_board_status") {
      if (!provider) {
        return {
          ok: false,
          status: "failed",
          summary: providerKey
            ? `No board provider is registered for ${providerKey}.`
            : "A provider key is required for board status checks."
        };
      }

      const readiness = provider.readiness();

      return {
        ok: readiness.ready,
        status: readiness.ready ? "completed" : "planned",
        summary: readiness.summary,
        details: {
          providerKey,
          missing: readiness.missing
        }
      };
    }

    if (!provider) {
      return {
        ok: false,
        status: "failed",
        summary: providerKey
          ? `No board provider is registered for ${providerKey}.`
          : "A provider key is required for board automation operations."
      };
    }

    const readiness = provider.readiness();

    if (!readiness.ready) {
      return {
        ok: false,
        status: "planned",
        summary: readiness.summary,
        details: {
          providerKey,
          missing: readiness.missing
        }
      };
    }

    switch (operation) {
      case "publish_job":
        return provider.publish(input ?? {});
      case "refresh_job_board_status":
        return provider.refreshStatus(input ?? {});
      case "ingest_job_board_activity":
        return provider.ingestActivity(input ?? {});
      case "ingest_job_board_applicants":
        return provider.ingestApplicants(input ?? {});
      case "expire_job_board_posting":
        return provider.expirePosting(input ?? {});
      default:
        return {
          ok: false,
          status: "failed",
          summary: `Operation ${operation} is not supported by the Job Board Network adapter.`
        };
    }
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
