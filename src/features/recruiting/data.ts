import { z } from "zod";

import {
  hasMicrosoftAuthConfig,
  hasSupabaseConfig,
  hasSupabaseServiceRole
} from "@/config/env";
import {
  defaultRecruitingStageDefinitions,
  normalizeRecruitingPriority
} from "@/features/recruiting/catalog";
import { getRecruitingSettings } from "@/features/recruiting/settings";
import { getConnectorAdapter } from "@/features/platform/connectors";
import {
  recruitingApplications as demoApplications,
  recruitingActivityEvents as demoActivityEvents,
  recruitingCandidateNotes as demoCandidateNotes,
  recruitingBoardActivities as demoBoardActivities,
  recruitingCandidates as demoCandidates,
  recruitingInterviewFeedback as demoInterviewFeedback,
  recruitingJobBoardPostings as demoJobBoardPostings,
  recruitingJobNotes as demoJobNotes,
  recruitingJobs as demoJobs,
  recruitingSubmissions as demoSubmissions
} from "@/data/demo";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import type {
  RecruitingApplication,
  RecruitingApplicationInput,
  RecruitingApplicationStageChangeInput,
  RecruitingBoardAutomationData,
  RecruitingActivityEvent,
  RecruitingBoardActivity,
  RecruitingBoardInsight,
  RecruitingBoardProvider,
  RecruitingBoardProviderHealth,
  RecruitingBoardSyncIssue,
  RecruitingBulkPublishInput,
  RecruitingCandidate,
  RecruitingCandidateMatch,
  RecruitingCandidateDetail,
  RecruitingCandidateInput,
  RecruitingCandidateNote,
  RecruitingCandidateNoteInput,
  RecruitingCandidateUpdateInput,
  RecruitingExportKind,
  RecruitingHealthSummary,
  RecruitingImportBatch,
  RecruitingImportResult,
  RecruitingInterviewerQueueItem,
  RecruitingInterviewFeedback,
  RecruitingInterviewFeedbackInput,
  RecruitingJobMatch,
  RecruitingJobShortlist,
  RecruitingJobBoardPosting,
  RecruitingJobBoardPostingInput,
  RecruitingJobDetail,
  RecruitingJobNote,
  RecruitingJobNoteInput,
  RecruitingJob,
  RecruitingJobArchiveInput,
  RecruitingJobInput,
  RecruitingJobUpdateInput,
  RecruitingSearchFilters,
  RecruitingOperationJob,
  RecruitingOperationJobType,
  RecruitingSubmissionApprovalInput,
  RecruitingSubmissionDeliveryInput,
  RecruitingSubmissionDetail,
  RecruitingSubmissionPacket,
  RecruitingStageSummary,
  RecruitingSubmission,
  RecruitingSubmissionReturnInput,
  RecruitingSubmissionInput
  ,
  RecruitingSubmissionUpdateInput
} from "./types";

const jobSchema = z.object({
  internalJobId: z.string().trim().max(50).optional(),
  title: z.string().trim().min(3, "Job title is required."),
  clientName: z.string().trim().optional(),
  department: z.string().trim().optional(),
  location: z.string().trim().optional(),
  priority: z.string().trim().optional(),
  status: z.string().trim().optional(),
  description: z.string().trim().max(2000, "Description is too long.").optional()
});

const candidateSchema = z.object({
  fullName: z.string().trim().min(2, "Candidate name is required."),
  email: z.string().trim().email("Email must be valid.").optional().or(z.literal("")),
  phone: z.string().trim().max(50).optional(),
  source: z.string().trim().max(100).optional(),
  location: z.string().trim().max(120).optional(),
  skillsSummary: z.string().trim().max(1000, "Skills summary is too long.").optional(),
  resumeUrl: z.string().trim().url("Resume URL must be valid.").optional().or(z.literal("")),
  resumeFileName: z.string().trim().max(160).optional(),
  candidateStatus: z.string().trim().max(80).optional(),
  ownerName: z.string().trim().max(120).optional()
});

const applicationSchema = z.object({
  requisitionId: z.string().uuid("Select a valid job requisition."),
  candidateId: z.string().uuid("Select a valid candidate."),
  stage: z.string().trim().optional()
});

const noteSchema = z.object({
  requisitionId: z.string().uuid("Select a valid job requisition."),
  authorName: z.string().trim().max(120).optional(),
  note: z.string().trim().min(4, "A job note is required.").max(2000, "Note is too long.")
});

const candidateNoteSchema = z.object({
  candidateId: z.string().uuid("Select a valid candidate."),
  authorName: z.string().trim().max(120).optional(),
  note: z
    .string()
    .trim()
    .min(4, "A recruiter note is required.")
    .max(2000, "Note is too long.")
});

const stageChangeSchema = z.object({
  applicationId: z.string().uuid("Select a valid application."),
  stage: z.string().trim().min(2, "Select a valid stage.").max(120, "Stage is too long."),
  note: z.string().trim().max(2000, "Note is too long.").optional(),
  actorName: z.string().trim().max(120).optional()
});

const jobBoardPostingSchema = z.object({
  requisitionId: z.string().uuid("Select a valid job requisition."),
  boardName: z.string().trim().min(2, "Board name is required."),
  providerKey: z.string().trim().optional(),
  postingStatus: z.string().trim().optional(),
  expiresAt: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || !Number.isNaN(Date.parse(value)), "Expiry date must be valid.")
});

const submissionSchema = z.object({
  applicationId: z.string().uuid("Select a valid application."),
  submittedTo: z.string().trim().optional(),
  templateName: z.string().trim().optional(),
  presetKey: z.string().trim().optional(),
  status: z.string().trim().optional(),
  sentAt: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || !Number.isNaN(Date.parse(value)), "Submission date must be valid."),
  redactedFields: z.string().trim().optional(),
  summaryOverride: z.string().trim().max(1200).optional(),
  recruiterNotes: z.string().trim().max(2000).optional(),
  deliveryRecipients: z.string().trim().optional(),
  recruiterOwnerName: z.string().trim().max(120).optional(),
  recruiterOwnerEmail: z.string().trim().email().optional().or(z.literal(""))
});

const submissionApprovalSchema = z.object({
  submissionId: z.string().uuid("Select a valid submission."),
  approverName: z.string().trim().max(120).optional(),
  approverEmail: z.string().trim().email().optional().or(z.literal("")),
  approvalNotes: z.string().trim().max(2000).optional()
});

const submissionReturnSchema = z.object({
  submissionId: z.string().uuid("Select a valid submission."),
  approverName: z.string().trim().max(120).optional(),
  approverEmail: z.string().trim().email().optional().or(z.literal("")),
  returnReason: z.string().trim().min(4, "Return reason is required.").max(2000)
});

const submissionDeliverySchema = z.object({
  submissionId: z.string().uuid("Select a valid submission."),
  deliveryMode: z.enum(["manual", "graph"]),
  deliveryRecipients: z.string().trim().optional(),
  actorName: z.string().trim().max(120).optional(),
  actorEmail: z.string().trim().email().optional().or(z.literal(""))
});

const interviewFeedbackSchema = z.object({
  applicationId: z.string().uuid("Select a valid application."),
  interviewerName: z.string().trim().min(2, "Interviewer name is required.").max(120),
  recommendation: z.string().trim().min(2, "Select a recommendation.").max(80),
  notes: z.string().trim().min(4, "Feedback notes are required.").max(2000)
});

type DbJobRow = {
  id: string;
  internal_job_id: string | null;
  title: string;
  client_name: string | null;
  department: string | null;
  location: string | null;
  priority: string | null;
  status: string;
  description: string | null;
  created_at: string | null;
  archived_at: string | null;
};

type DbCandidateRow = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  source: string | null;
  location: string | null;
  skills_summary: string | null;
  resume_url: string | null;
  resume_file_name: string | null;
  candidate_status: string | null;
  owner_name: string | null;
  source_provider_key: string | null;
  source_metadata: Record<string, unknown> | null;
  profile_freshness_days: number | null;
  created_at: string | null;
};

type DbApplicationRow = {
  id: string;
  requisition_id: string;
  candidate_id: string;
  stage: string;
  submission_ready: boolean | null;
  interviewer_owner: string | null;
  source_provider_key: string | null;
  ingestion_metadata: Record<string, unknown> | null;
  last_stage_change_at: string | null;
  created_at: string | null;
  job_requisitions: {
    title: string;
    client_name: string | null;
  }[] | null;
  candidates: {
    full_name: string;
  }[] | null;
};

type DbJobNoteRow = {
  id: string;
  requisition_id: string;
  note: string;
  author_name: string | null;
  created_at: string | null;
  employee_profiles: {
    full_name: string | null;
  }[] | null;
  job_requisitions: {
    title: string;
  }[] | null;
};

type DbJobBoardPostingRow = {
  id: string;
  requisition_id: string;
  provider_key: string | null;
  board_name: string;
  posting_status: string;
  external_posting_id: string | null;
  provider_status: string | null;
  raw_provider_status: string | null;
  last_synced_at: string | null;
  last_ingested_at: string | null;
  sync_cursor: string | null;
  warning_flags: string[] | null;
  latest_sync_run_id: string | null;
  last_error: string | null;
  expires_at: string | null;
  published_at: string | null;
  publish_url: string | null;
  created_at: string | null;
  job_requisitions: {
    title: string;
  }[] | null;
};

type DbBoardActivityRow = {
  id: string;
  requisition_id: string | null;
  provider_key: string;
  board_name: string;
  activity_type: RecruitingBoardActivity["activityType"];
  headline: string;
  detail: string | null;
  candidate_name: string | null;
  application_stage: string | null;
  occurred_at: string;
  external_activity_id: string | null;
  dedupe_key: string | null;
  sync_run_id: string | null;
  job_requisitions: {
    title: string;
  }[] | null;
};

type DbBoardSyncRunRow = {
  id: string;
  status: string;
  started_at: string | null;
  completed_at: string | null;
  trigger_source: string | null;
  retry_count: number | null;
  failure_reason: string | null;
  next_retry_at: string | null;
  actor_email: string | null;
  details: Record<string, unknown> | null;
};

type DbImportBatchRow = {
  id: string;
  entity: "jobs" | "candidates";
  status: string;
  row_count: number | null;
  imported_count: number | null;
  failed_count: number | null;
  errors: string[] | null;
  actor_email: string | null;
  sync_run_id: string | null;
  created_at: string | null;
  completed_at: string | null;
};

type DbSubmissionRow = {
  id: string;
  application_id: string;
  submitted_to: string | null;
  template_name: string | null;
  status: string | null;
  workflow_status: string | null;
  recruiter_owner_name: string | null;
  recruiter_owner_email: string | null;
  approver_name: string | null;
  approver_email: string | null;
  approval_requested_at: string | null;
  approved_at: string | null;
  returned_at: string | null;
  approval_notes: string | null;
  return_reason: string | null;
  delivery_mode: string | null;
  delivery_recipients: string[] | null;
  delivery_summary: string | null;
  delivery_error: string | null;
  packet_preview: RecruitingSubmissionPacket | null;
  submission_payload: Record<string, unknown> | null;
  sent_at: string | null;
  redacted_fields: string[] | null;
  created_at: string | null;
  candidate_applications: {
    candidate_id: string;
    candidates: {
      full_name: string;
    }[] | null;
    job_requisitions: {
      title: string;
    }[] | null;
  }[] | null;
};

type DbCandidateNoteRow = {
  id: string;
  candidate_id: string;
  note: string;
  author_name: string | null;
  created_at: string | null;
  employee_profiles: {
    full_name: string | null;
  }[] | null;
  candidates: {
    full_name: string;
  }[] | null;
};

type DbActivityEventRow = {
  id: string;
  candidate_id: string;
  application_id: string | null;
  requisition_id: string | null;
  event_type: RecruitingActivityEvent["eventType"];
  headline: string;
  detail: string;
  stage_label: string | null;
  actor_name: string | null;
  created_at: string;
  employee_profiles: {
    full_name: string | null;
  }[] | null;
  candidates: {
    full_name: string;
  }[] | null;
  job_requisitions: {
    title: string;
  }[] | null;
};

type DbInterviewFeedbackRow = {
  id: string;
  application_id: string;
  interviewer_name: string;
  recommendation: string;
  notes: string;
  created_at: string | null;
  candidate_applications: {
    candidate_id: string;
    candidates: {
      full_name: string;
    }[] | null;
    job_requisitions: {
      title: string;
    }[] | null;
  }[] | null;
};

export type RecruitingDashboardData = {
  jobs: RecruitingJob[];
  candidates: RecruitingCandidate[];
  applications: RecruitingApplication[];
  jobNotes: RecruitingJobNote[];
  jobBoardPostings: RecruitingJobBoardPosting[];
  boardActivities: RecruitingBoardActivity[];
  submissions: RecruitingSubmission[];
  source: "supabase" | "demo";
};

export const recruitingBoardProviders: RecruitingBoardProvider[] = [
  { key: "linkedin", name: "LinkedIn", category: "core", defaultExpiryDays: 30 },
  { key: "dice", name: "Dice", category: "core", defaultExpiryDays: 30 },
  { key: "indeed", name: "Indeed", category: "extended", defaultExpiryDays: 30 },
  { key: "clearancejobs", name: "ClearanceJobs", category: "extended", defaultExpiryDays: 21 },
  { key: "ziprecruiter", name: "ZipRecruiter", category: "extended", defaultExpiryDays: 30 }
];

const bulkPublishSchema = z.object({
  requisitionId: z.string().uuid("Select a valid job requisition."),
  providerKeys: z.array(z.string().trim()).min(1, "Select at least one publishing platform.")
});

function getBoardProvider(providerKey: string) {
  return recruitingBoardProviders.find((provider) => provider.key === providerKey);
}

function getBoardProviderLabel(providerKey: string) {
  return getBoardProvider(providerKey)?.name ?? providerKey;
}

function buildPublishUrl(providerKey: string, jobId: string) {
  switch (providerKey) {
    case "linkedin":
      return `https://www.linkedin.com/jobs/view/${jobId}`;
    case "dice":
      return `https://www.dice.com/job-detail/${jobId}`;
    case "indeed":
      return `https://www.indeed.com/viewjob?jk=${jobId}`;
    case "clearancejobs":
      return `https://www.clearancejobs.com/jobs/${jobId}`;
    case "ziprecruiter":
      return `https://www.ziprecruiter.com/jobs/${jobId}`;
    default:
      return null;
  }
}

function tokenize(value: string | null | undefined) {
  return normalize(value)
    .split(/[^a-z0-9]+/g)
    .filter((token) => token.length > 2);
}

function uniqueTokens(values: Array<string | null | undefined>) {
  return [...new Set(values.flatMap((value) => tokenize(value)))];
}

function rankJobsForCandidate(
  candidate: RecruitingCandidate,
  jobs: RecruitingJob[]
): RecruitingJobMatch[] {
  const candidateTokens = uniqueTokens([
    candidate.fullName,
    candidate.skillsSummary,
    candidate.location,
    candidate.source
  ]);

  return jobs
    .map((job) => {
      const reasons: string[] = [];
      let score = 0;
      const jobTokens = uniqueTokens([
        job.title,
        job.clientName,
        job.location,
        job.description
      ]);

      const overlappingTokens = candidateTokens.filter((token) => jobTokens.includes(token));

      if (overlappingTokens.length > 0) {
        score += Math.min(overlappingTokens.length * 18, 54);
        reasons.push(`Shared keywords: ${overlappingTokens.slice(0, 3).join(", ")}`);
      }

      if (
        candidate.location &&
        job.location &&
        normalize(candidate.location).includes(normalize(job.location))
      ) {
        score += 18;
        reasons.push("Location alignment");
      } else if (
        candidate.location &&
        job.location &&
        (normalize(candidate.location).includes("remote") ||
          normalize(job.location).includes("remote"))
      ) {
        score += 10;
        reasons.push("Remote-friendly location fit");
      }

      if (
        candidate.skillsSummary &&
        (fuzzyIncludes(job.title, candidate.skillsSummary) ||
          fuzzyIncludes(job.description ?? "", candidate.skillsSummary))
      ) {
        score += 14;
        reasons.push("Skills summary aligns with role");
      }

      if (job.priority.toLowerCase() === "critical") {
        score += 8;
        reasons.push("Critical hiring priority");
      }

      if (job.status.toLowerCase() === "open") {
        score += 6;
      }

      return {
        jobId: job.id,
        jobTitle: job.title,
        clientName: job.clientName,
        score: Math.min(score, 100),
        reasons: reasons.length > 0 ? reasons : ["General relevance match"]
      };
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, 5);
}

function rankCandidatesForJob(
  job: RecruitingJob,
  candidates: RecruitingCandidate[]
): RecruitingCandidateMatch[] {
  const jobTokens = uniqueTokens([job.title, job.clientName, job.location, job.description]);

  return candidates
    .map((candidate) => {
      const reasons: string[] = [];
      let score = 0;
      const candidateTokens = uniqueTokens([
        candidate.fullName,
        candidate.skillsSummary,
        candidate.location,
        candidate.source
      ]);

      const overlappingTokens = candidateTokens.filter((token) => jobTokens.includes(token));

      if (overlappingTokens.length > 0) {
        score += Math.min(overlappingTokens.length * 18, 54);
        reasons.push(`Shared keywords: ${overlappingTokens.slice(0, 3).join(", ")}`);
      }

      if (
        candidate.location &&
        job.location &&
        normalize(job.location).includes(normalize(candidate.location))
      ) {
        score += 18;
        reasons.push("Location alignment");
      } else if (
        candidate.location &&
        job.location &&
        (normalize(candidate.location).includes("remote") ||
          normalize(job.location).includes("remote"))
      ) {
        score += 10;
        reasons.push("Remote-friendly location fit");
      }

      if (
        candidate.skillsSummary &&
        (fuzzyIncludes(candidate.skillsSummary, job.title) ||
          fuzzyIncludes(candidate.skillsSummary, job.description ?? ""))
      ) {
        score += 14;
        reasons.push("Skills summary aligns with role");
      }

      if (candidate.profileFreshnessDays !== null && candidate.profileFreshnessDays <= 14) {
        score += 8;
        reasons.push("Fresh profile");
      }

      return {
        candidateId: candidate.id,
        candidateName: candidate.fullName,
        location: candidate.location,
        source: candidate.source,
        score: Math.min(score, 100),
        reasons: reasons.length > 0 ? reasons : ["General relevance match"]
      };
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, 3);
}

function normalize(value: string | null | undefined) {
  return (value ?? "").toLowerCase();
}

function fuzzyIncludes(haystack: string, needle: string) {
  const normalizedHaystack = normalize(haystack);
  const normalizedNeedle = normalize(needle).trim();

  if (!normalizedNeedle) {
    return true;
  }

  if (normalizedHaystack.includes(normalizedNeedle)) {
    return true;
  }

  let cursor = 0;

  for (const char of normalizedNeedle) {
    cursor = normalizedHaystack.indexOf(char, cursor);

    if (cursor === -1) {
      return false;
    }

    cursor += 1;
  }

  return true;
}

function matchesBooleanSkillQuery(haystack: string | null | undefined, rawQuery: string | undefined) {
  const query = rawQuery?.trim();

  if (!query) {
    return true;
  }

  const normalizedHaystack = normalize(haystack);

  if (!normalizedHaystack) {
    return false;
  }

  const orGroups = query
    .split(/\s+OR\s+/i)
    .map((group) => group.trim())
    .filter(Boolean);

  return orGroups.some((group) => {
    const andTerms = group
      .split(/\s+AND\s+/i)
      .map((term) => term.trim())
      .filter(Boolean);

    return andTerms.every((term) => {
      const isNegated = /^NOT\s+/i.test(term);
      const cleanedTerm = term.replace(/^NOT\s+/i, "").trim().toLowerCase();

      if (!cleanedTerm) {
        return true;
      }

      const matched = normalizedHaystack.includes(cleanedTerm);
      return isNegated ? !matched : matched;
    });
  });
}

function isWithinRecency(createdAt: string | null, recency: string | undefined) {
  if (!recency || recency === "any" || !createdAt) {
    return true;
  }

  const createdTime = new Date(createdAt).getTime();

  if (Number.isNaN(createdTime)) {
    return false;
  }

  const now = Date.now();
  const days = Number.parseInt(recency, 10);

  if (Number.isNaN(days)) {
    return true;
  }

  return now - createdTime <= days * 24 * 60 * 60 * 1000;
}

function demoId(value: string) {
  return value.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");
}

function asDemoSubmissionPayload(
  value: Record<string, unknown> | null | undefined
): {
  templateKey?: unknown;
  tone?: unknown;
  summary?: unknown;
  sections?: unknown;
} | null {
  return value ? value : null;
}

function mapJob(row: DbJobRow): RecruitingJob {
  return {
    id: row.id,
    internalJobId: row.internal_job_id,
    title: row.title,
    clientName: row.client_name,
    department: row.department,
    location: row.location,
    priority: normalizeRecruitingPriority(row.priority),
    status: row.status,
    description: row.description,
    createdAt: row.created_at,
    archivedAt: row.archived_at
  };
}

function mapCandidate(row: DbCandidateRow): RecruitingCandidate {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    source: row.source,
    location: row.location,
    skillsSummary: row.skills_summary,
    resumeUrl: row.resume_url,
    resumeFileName: row.resume_file_name,
    candidateStatus: row.candidate_status,
    ownerName: row.owner_name,
    sourceProviderKey: row.source_provider_key,
    sourceMetadata: row.source_metadata ?? null,
    profileFreshnessDays: row.profile_freshness_days,
    createdAt: row.created_at
  };
}

function mapApplication(row: DbApplicationRow): RecruitingApplication {
  const job = row.job_requisitions?.[0] ?? null;
  const candidate = row.candidates?.[0] ?? null;

  return {
    id: row.id,
    requisitionId: row.requisition_id,
    candidateId: row.candidate_id,
    candidateName: candidate?.full_name ?? "Unknown candidate",
    jobTitle: job?.title ?? "Unknown role",
    clientName: job?.client_name ?? null,
    stage: row.stage,
    submissionReady: Boolean(row.submission_ready),
    interviewerOwner: row.interviewer_owner,
    sourceProviderKey: row.source_provider_key,
    ingestionMetadata: row.ingestion_metadata ?? null,
    lastStageChangeAt: row.last_stage_change_at,
    createdAt: row.created_at
  };
}

function mapJobNote(row: DbJobNoteRow): RecruitingJobNote {
  const author = row.author_name ?? row.employee_profiles?.[0]?.full_name ?? "Recruiting Team";
  const job = row.job_requisitions?.[0]?.title ?? "Unknown role";

  return {
    id: row.id,
    requisitionId: row.requisition_id,
    jobTitle: job,
    authorName: author,
    note: row.note,
    createdAt: row.created_at
  };
}

function mapJobBoardPosting(row: DbJobBoardPostingRow): RecruitingJobBoardPosting {
  return {
    id: row.id,
    requisitionId: row.requisition_id,
    jobTitle: row.job_requisitions?.[0]?.title ?? "Unknown role",
    providerKey: row.provider_key ?? normalize(row.board_name),
    boardName: row.board_name,
    postingStatus: row.posting_status,
    externalPostingId: row.external_posting_id,
    providerStatus: row.provider_status,
    rawProviderStatus: row.raw_provider_status,
    lastSyncedAt: row.last_synced_at,
    lastIngestedAt: row.last_ingested_at,
    syncCursor: row.sync_cursor,
    warningFlags: row.warning_flags ?? [],
    latestSyncRunId: row.latest_sync_run_id,
    lastError: row.last_error,
    expiresAt: row.expires_at,
    publishedAt: row.published_at,
    publishUrl: row.publish_url,
    createdAt: row.created_at
  };
}

function mapBoardActivity(row: DbBoardActivityRow): RecruitingBoardActivity {
  return {
    id: row.id,
    requisitionId: row.requisition_id,
    syncRunId: row.sync_run_id,
    providerKey: row.provider_key,
    boardName: row.board_name,
    jobTitle: row.job_requisitions?.[0]?.title ?? "Unknown role",
    activityType: row.activity_type,
    headline: row.headline,
    detail: row.detail ?? "Board activity was recorded.",
    activityAt: row.occurred_at,
    candidateName: row.candidate_name ?? undefined,
    applicationStage: row.application_stage ?? undefined,
    externalActivityId: row.external_activity_id,
    dedupeKey: row.dedupe_key
  };
}

function mapSubmission(row: DbSubmissionRow): RecruitingSubmission {
  const application = row.candidate_applications?.[0];

  return {
    id: row.id,
    applicationId: row.application_id,
    candidateId: application?.candidate_id,
    candidateName: application?.candidates?.[0]?.full_name ?? "Unknown candidate",
    jobTitle: application?.job_requisitions?.[0]?.title ?? "Unknown role",
    submittedTo: row.submitted_to,
    templateName: row.template_name,
    status: row.status,
    workflowStatus:
      (row.workflow_status as RecruitingSubmission["workflowStatus"] | null) ?? "draft",
    recruiterOwnerName: row.recruiter_owner_name,
    recruiterOwnerEmail: row.recruiter_owner_email,
    approverName: row.approver_name,
    approverEmail: row.approver_email,
    approvalRequestedAt: row.approval_requested_at,
    approvedAt: row.approved_at,
    returnedAt: row.returned_at,
    approvalNotes: row.approval_notes,
    returnReason: row.return_reason,
    deliveryMode:
      row.delivery_mode === "manual" || row.delivery_mode === "graph"
        ? row.delivery_mode
        : null,
    deliveryRecipients: row.delivery_recipients ?? [],
    deliverySummary: row.delivery_summary,
    deliveryError: row.delivery_error,
    packetPreview: row.packet_preview,
    submissionPayload: row.submission_payload,
    sentAt: row.sent_at,
    redactedFields: row.redacted_fields ?? [],
    createdAt: row.created_at
  };
}

function mapCandidateNote(row: DbCandidateNoteRow): RecruitingCandidateNote {
  return {
    id: row.id,
    candidateId: row.candidate_id,
    candidateName: row.candidates?.[0]?.full_name ?? "Unknown candidate",
    authorName: row.author_name ?? row.employee_profiles?.[0]?.full_name ?? "Recruiting Team",
    note: row.note,
    createdAt: row.created_at
  };
}

function mapActivityEvent(row: DbActivityEventRow): RecruitingActivityEvent {
  return {
    id: row.id,
    candidateId: row.candidate_id,
    applicationId: row.application_id,
    requisitionId: row.requisition_id,
    candidateName: row.candidates?.[0]?.full_name ?? "Unknown candidate",
    jobTitle: row.job_requisitions?.[0]?.title ?? null,
    actorName: row.actor_name ?? row.employee_profiles?.[0]?.full_name ?? "Recruiting Team",
    eventType: row.event_type,
    headline: row.headline,
    detail: row.detail,
    stageLabel: row.stage_label,
    createdAt: row.created_at
  };
}

function mapInterviewFeedback(row: DbInterviewFeedbackRow): RecruitingInterviewFeedback {
  const application = row.candidate_applications?.[0];

  return {
    id: row.id,
    applicationId: row.application_id,
    candidateId: application?.candidate_id ?? "",
    candidateName: application?.candidates?.[0]?.full_name ?? "Unknown candidate",
    jobTitle: application?.job_requisitions?.[0]?.title ?? "Unknown role",
    interviewerName: row.interviewer_name,
    recommendation: row.recommendation,
    notes: row.notes,
    createdAt: row.created_at
  };
}

function getDemoDashboardData(): RecruitingDashboardData {
  const jobs: RecruitingJob[] = demoJobs.map((job) => ({
    id: demoId(job.title),
    internalJobId: job.internalJobId,
    title: job.title,
    clientName: job.clientName,
    department: "Client Delivery",
    location: job.location,
    priority: normalizeRecruitingPriority(job.priority),
    status: job.status,
    description: job.description,
    createdAt: null,
    archivedAt: null
  }));

  const candidates: RecruitingCandidate[] = demoCandidates.map((candidate) => ({
    id: demoId(candidate.fullName),
    fullName: candidate.fullName,
    email: candidate.email,
    phone: candidate.phone,
    source: candidate.source,
    location: candidate.location,
    skillsSummary: candidate.skillsSummary,
    resumeUrl: candidate.resumeUrl ?? null,
    resumeFileName: candidate.resumeFileName ?? null,
    candidateStatus: candidate.candidateStatus ?? "Active",
    ownerName: candidate.ownerName ?? "Talent Team",
    profileFreshnessDays: candidate.profileFreshnessDays,
    createdAt: null
  }));

  const applications: RecruitingApplication[] = demoApplications.map((application) => ({
    id: demoId(`${application.candidateName}-${application.jobTitle}`),
    requisitionId: demoId(application.jobTitle),
    candidateId: demoId(application.candidateName),
    candidateName: application.candidateName,
    jobTitle: application.jobTitle,
    clientName: application.clientName,
    stage: application.stage,
    submissionReady: application.submissionReady,
    interviewerOwner: application.interviewerOwner ?? null,
    lastStageChangeAt: application.lastStageChangeAt ?? null,
    createdAt: null
  }));

  const jobNotes: RecruitingJobNote[] = demoJobNotes.map((note) => ({
    id: demoId(`${note.jobTitle}-${note.authorName}-${note.createdAt}`),
    requisitionId: demoId(note.jobTitle),
    jobTitle: note.jobTitle,
    authorName: note.authorName,
    note: note.note,
    createdAt: note.createdAt
  }));

  const jobBoardPostings: RecruitingJobBoardPosting[] = demoJobBoardPostings.map((posting) => ({
    id: demoId(`${posting.jobTitle}-${posting.boardName}`),
    requisitionId: demoId(posting.jobTitle),
    jobTitle: posting.jobTitle,
    providerKey: posting.providerKey,
    boardName: posting.boardName,
    postingStatus: posting.postingStatus,
    externalPostingId: `${posting.providerKey}-${demoId(posting.jobTitle)}`,
    providerStatus: normalize(posting.postingStatus) === "expired" ? "expired" : "live",
    rawProviderStatus: posting.postingStatus.toUpperCase().replaceAll(/\s+/g, "_"),
    lastSyncedAt: posting.publishedAt ?? posting.expiresAt ?? null,
    lastIngestedAt: posting.publishedAt ?? null,
    syncCursor: `${posting.providerKey}:${demoId(posting.jobTitle)}`,
    warningFlags: normalize(posting.postingStatus).includes("expired") ? ["expired"] : [],
    latestSyncRunId: null,
    lastError: null,
    expiresAt: posting.expiresAt,
    publishedAt: posting.publishedAt,
    publishUrl: posting.publishUrl,
    createdAt: null
  }));

  const submissions: RecruitingSubmission[] = demoSubmissions.map((submission) => {
    const payload = asDemoSubmissionPayload(submission.submissionPayload);

    return {
      id: demoId(`${submission.candidateName}-${submission.jobTitle}-${submission.sentAt}`),
      applicationId: demoId(`${submission.candidateName}-${submission.jobTitle}`),
      candidateId: demoId(submission.candidateName),
      candidateName: submission.candidateName,
      jobTitle: submission.jobTitle,
      submittedTo: submission.submittedTo,
      templateName: submission.templateName,
      status: submission.status ?? "Sent",
      workflowStatus:
        (submission.status ?? "Sent").toLowerCase() === "draft" ? "draft" : "sent",
      recruiterOwnerName: "Talent Team",
      recruiterOwnerEmail: "talent@zenius.com",
      approverName:
        (submission.status ?? "Sent").toLowerCase() === "draft" ? null : "Recruiting Manager",
      approverEmail:
        (submission.status ?? "Sent").toLowerCase() === "draft"
          ? null
          : "recruiting.manager@zenius.com",
      approvalRequestedAt: null,
      approvedAt:
        (submission.status ?? "Sent").toLowerCase() === "draft" ? null : submission.sentAt,
      returnedAt: null,
      approvalNotes: null,
      returnReason: null,
      deliveryMode: (submission.status ?? "Sent").toLowerCase() === "draft" ? null : "manual",
      deliveryRecipients: submission.submittedTo ? [submission.submittedTo] : [],
      deliverySummary:
        (submission.status ?? "Sent").toLowerCase() === "draft"
          ? null
          : "Submission recorded in ATS.",
      deliveryError: null,
      packetPreview:
        payload && Array.isArray(payload.sections)
          ? {
              title: `${submission.candidateName} for ${submission.jobTitle}`,
              recipientLabel: submission.submittedTo ?? "Client Program Office",
              templateKey: typeof payload.templateKey === "string" ? payload.templateKey : null,
              tone: typeof payload.tone === "string" ? payload.tone : "concise",
              redactedFields: submission.redactedFields,
              summary:
                typeof payload.summary === "string" ? payload.summary : submission.candidateName,
              sections: payload.sections.map((section) => ({
                heading:
                  typeof (section as { heading?: unknown }).heading === "string"
                    ? String((section as { heading?: unknown }).heading)
                    : "Section",
                content:
                  typeof (section as { content?: unknown }).content === "string"
                    ? String((section as { content?: unknown }).content)
                    : ""
              }))
            }
          : null,
      submissionPayload: submission.submissionPayload ?? null,
      sentAt: submission.sentAt,
      redactedFields: submission.redactedFields,
      createdAt: null
    };
  });

  const boardActivities: RecruitingBoardActivity[] = demoBoardActivities.map<RecruitingBoardActivity>(
    (activity) => ({
      ...activity,
      activityType: activity.activityType as RecruitingBoardActivity["activityType"]
    })
  );

  return {
    jobs,
    candidates,
    applications,
    jobNotes,
    jobBoardPostings,
    boardActivities,
    submissions,
    source: "demo"
  };
}

function getDemoCandidateNotes(): RecruitingCandidateNote[] {
  return demoCandidateNotes.map((note) => ({
    id: demoId(`${note.candidateName}-${note.authorName}-${note.createdAt}`),
    candidateId: demoId(note.candidateName),
    candidateName: note.candidateName,
    authorName: note.authorName,
    note: note.note,
    createdAt: note.createdAt
  }));
}

function getDemoActivityEvents(
  applications: RecruitingApplication[],
  submissions: RecruitingSubmission[]
): RecruitingActivityEvent[] {
  const baseEvents = applications.map<RecruitingActivityEvent>((application) => ({
    id: `activity-${application.id}-created`,
    candidateId: application.candidateId,
    applicationId: application.id,
    requisitionId: application.requisitionId,
    candidateName: application.candidateName,
    jobTitle: application.jobTitle,
    actorName: "Recruiting Team",
    eventType: "application_created",
    headline: "Added to ATS pipeline",
    detail: `Candidate entered the recruiting workflow for ${application.jobTitle}.`,
    stageLabel: application.stage,
    createdAt: application.createdAt ?? "2026-03-30T08:00:00Z"
  }));

  const submissionEvents = submissions.map<RecruitingActivityEvent>((submission) => ({
    id: `activity-${submission.id}-submission`,
    candidateId: submission.candidateId ?? demoId(submission.candidateName),
    applicationId: submission.applicationId,
    requisitionId: null,
    candidateName: submission.candidateName,
    jobTitle: submission.jobTitle,
    actorName: "Talent Team",
    eventType: "submission",
    headline: "Submission sent to client",
    detail:
      submission.submittedTo
        ? `Submission package was sent to ${submission.submittedTo}.`
        : "Submission package was sent to the client.",
    stageLabel: "Submitted",
    createdAt: submission.sentAt ?? submission.createdAt ?? "2026-03-31T12:00:00Z"
  }));

  const seededEvents = demoActivityEvents.map<RecruitingActivityEvent>((event) => ({
    id: event.id,
    candidateId: demoId(event.candidateName),
    applicationId: applications.find(
      (application) =>
        application.candidateName === event.candidateName &&
        application.jobTitle === event.jobTitle
    )?.id ?? null,
    requisitionId: applications.find(
      (application) =>
        application.candidateName === event.candidateName &&
        application.jobTitle === event.jobTitle
    )?.requisitionId ?? null,
    candidateName: event.candidateName,
    jobTitle: event.jobTitle ?? null,
    actorName: event.actorName,
    eventType: event.eventType as RecruitingActivityEvent["eventType"],
    headline: event.headline,
    detail: event.detail,
    stageLabel: event.stageLabel ?? null,
    createdAt: event.createdAt
  }));

  return [...baseEvents, ...submissionEvents, ...seededEvents].sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  );
}

function getDemoInterviewFeedback(
  applications: RecruitingApplication[]
): RecruitingInterviewFeedback[] {
  return demoInterviewFeedback.map((entry) => {
    const application = applications.find(
      (candidateApplication) =>
        candidateApplication.candidateName === entry.candidateName &&
        candidateApplication.jobTitle === entry.jobTitle
    );

    return {
      id: entry.id,
      applicationId: application?.id ?? "",
      candidateId: application?.candidateId ?? demoId(entry.candidateName),
      candidateName: entry.candidateName,
      jobTitle: entry.jobTitle,
      interviewerName: entry.interviewerName,
      recommendation: entry.recommendation,
      notes: entry.notes,
      createdAt: entry.createdAt
    };
  });
}

export async function getRecruitingDashboardData(): Promise<RecruitingDashboardData> {
  if (!hasSupabaseConfig()) {
    return getDemoDashboardData();
  }

  try {
    const supabase = await createSupabaseServerClient();
    const [jobsResult, candidatesResult, applicationsResult, notesResult, postingsResult, boardActivitiesResult, submissionsResult] = await Promise.all([
      supabase
        .from("job_requisitions")
        .select("id, internal_job_id, title, client_name, department, location, priority, status, description, created_at, archived_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("candidates")
        .select("id, full_name, email, phone, source, location, skills_summary, resume_url, resume_file_name, candidate_status, owner_name, source_provider_key, source_metadata, profile_freshness_days, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("candidate_applications")
        .select(
          "id, requisition_id, candidate_id, stage, submission_ready, interviewer_owner, source_provider_key, ingestion_metadata, last_stage_change_at, created_at, job_requisitions(title, client_name), candidates(full_name)"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("job_notes")
        .select("id, requisition_id, note, author_name, created_at, employee_profiles(full_name), job_requisitions(title)")
        .order("created_at", { ascending: false }),
      supabase
        .from("job_board_postings")
        .select(
          "id, requisition_id, provider_key, board_name, posting_status, external_posting_id, provider_status, raw_provider_status, last_synced_at, last_ingested_at, sync_cursor, warning_flags, latest_sync_run_id, last_error, expires_at, published_at, publish_url, created_at, job_requisitions(title)"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("job_board_activity_events")
        .select(
          "id, requisition_id, provider_key, board_name, activity_type, headline, detail, candidate_name, application_stage, occurred_at, external_activity_id, dedupe_key, sync_run_id, job_requisitions(title)"
        )
        .order("occurred_at", { ascending: false })
        .limit(30),
      supabase
        .from("candidate_submissions")
        .select(
          "id, application_id, submitted_to, template_name, status, workflow_status, recruiter_owner_name, recruiter_owner_email, approver_name, approver_email, approval_requested_at, approved_at, returned_at, approval_notes, return_reason, delivery_mode, delivery_recipients, delivery_summary, delivery_error, packet_preview, submission_payload, sent_at, redacted_fields, created_at, candidate_applications(candidate_id, candidates(full_name), job_requisitions(title))"
        )
        .order("created_at", { ascending: false })
    ]);

    if (
      jobsResult.error ||
      candidatesResult.error ||
      applicationsResult.error ||
      notesResult.error ||
      postingsResult.error ||
      boardActivitiesResult.error ||
      submissionsResult.error
    ) {
      throw (
        jobsResult.error ??
        candidatesResult.error ??
        applicationsResult.error ??
        notesResult.error ??
        postingsResult.error ??
        boardActivitiesResult.error ??
        submissionsResult.error
      );
    }

    return {
      jobs: (jobsResult.data ?? []).map((row) => mapJob(row as DbJobRow)),
      candidates: (candidatesResult.data ?? []).map((row) => mapCandidate(row as DbCandidateRow)),
      applications: (applicationsResult.data ?? []).map((row) =>
        mapApplication(row as DbApplicationRow)
      ),
      jobNotes: (notesResult.data ?? []).map((row) => mapJobNote(row as DbJobNoteRow)),
      jobBoardPostings: (postingsResult.data ?? []).map((row) =>
        mapJobBoardPosting(row as DbJobBoardPostingRow)
      ),
      boardActivities: (boardActivitiesResult.data ?? []).map((row) =>
        mapBoardActivity(row as DbBoardActivityRow)
      ),
      submissions: (submissionsResult.data ?? []).map((row) =>
        mapSubmission(row as DbSubmissionRow)
      ),
      source: "supabase"
    };
  } catch {
    return getDemoDashboardData();
  }
}

export function filterRecruitingDashboardData(
  data: RecruitingDashboardData,
  filters: RecruitingSearchFilters
) {
  const query = filters.q?.trim() ?? "";
  const skillsQuery = filters.skillsQuery?.trim() ?? "";
  const stage = filters.stage?.trim().toLowerCase() ?? "";
  const location = filters.location?.trim().toLowerCase() ?? "";
  const source = filters.source?.trim().toLowerCase() ?? "";
  const recency = filters.recency?.trim().toLowerCase() ?? "";

  const jobs = data.jobs.filter((job) => {
    const matchesQuery =
      fuzzyIncludes(job.title, query) ||
      fuzzyIncludes(job.clientName ?? "", query) ||
      fuzzyIncludes(job.internalJobId ?? "", query) ||
      fuzzyIncludes(job.description ?? "", query);
    const matchesSkills = matchesBooleanSkillQuery(job.description, skillsQuery);
    const matchesLocation = !location || normalize(job.location).includes(location);
    const matchesRecency = isWithinRecency(job.createdAt, recency);

    return matchesQuery && matchesSkills && matchesLocation && matchesRecency;
  });

  const candidates = data.candidates.filter((candidate) => {
    const matchesQuery =
      fuzzyIncludes(candidate.fullName, query) ||
      fuzzyIncludes(candidate.skillsSummary ?? "", query) ||
      fuzzyIncludes(candidate.email ?? "", query);
    const matchesSkills = matchesBooleanSkillQuery(candidate.skillsSummary, skillsQuery);
    const matchesLocation = !location || normalize(candidate.location).includes(location);
    const matchesSource = !source || normalize(candidate.source).includes(source);
    const matchesRecency = isWithinRecency(candidate.createdAt, recency);

    return matchesQuery && matchesSkills && matchesLocation && matchesSource && matchesRecency;
  });

  const visibleJobIds = new Set(jobs.map((job) => job.id));
  const visibleCandidateIds = new Set(candidates.map((candidate) => candidate.id));

  const applications = data.applications.filter((application) => {
    const matchesQuery =
      fuzzyIncludes(application.candidateName, query) ||
      fuzzyIncludes(application.jobTitle, query) ||
      fuzzyIncludes(application.clientName ?? "", query);
    const matchesStage = !stage || normalize(application.stage) === stage;
    const matchesRecency = isWithinRecency(application.createdAt, recency);
    const matchesEntities =
      (!query && !skillsQuery && !location && !source) ||
      visibleJobIds.has(application.requisitionId) ||
      visibleCandidateIds.has(application.candidateId) ||
      matchesQuery;

    return matchesQuery && matchesStage && matchesRecency && matchesEntities;
  });

  const visibleApplicationIds = new Set(applications.map((application) => application.id));
  const visibleJobTitles = new Set(jobs.map((job) => job.title));

  const jobNotes = data.jobNotes.filter(
    (note) =>
      (!query ||
        fuzzyIncludes(note.jobTitle, query) ||
        fuzzyIncludes(note.note, query) ||
        fuzzyIncludes(note.authorName, query)) &&
      (!visibleJobTitles.size || visibleJobTitles.has(note.jobTitle))
  );

  const jobBoardPostings = data.jobBoardPostings.filter(
    (posting) =>
      (!query ||
        fuzzyIncludes(posting.jobTitle, query) ||
        fuzzyIncludes(posting.boardName, query) ||
        fuzzyIncludes(posting.postingStatus, query)) &&
      (!visibleJobTitles.size || visibleJobTitles.has(posting.jobTitle))
  );

  const submissions = data.submissions.filter(
    (submission) =>
      (!query ||
        fuzzyIncludes(submission.candidateName, query) ||
        fuzzyIncludes(submission.jobTitle, query) ||
        fuzzyIncludes(submission.templateName ?? "", query) ||
        fuzzyIncludes(submission.submittedTo ?? "", query)) &&
      (!visibleApplicationIds.size || visibleApplicationIds.has(submission.applicationId))
  );

  return {
    ...data,
    jobs,
    candidates,
    applications,
    jobNotes,
    jobBoardPostings,
    submissions
  };
}

export async function getRecruitingCandidateDetail(
  candidateId: string
): Promise<RecruitingCandidateDetail | null> {
  const dashboardData = await getRecruitingDashboardData();
  const candidate = dashboardData.candidates.find((entry) => entry.id === candidateId);

  if (!candidate) {
    return null;
  }

  const applications = dashboardData.applications.filter(
    (application) => application.candidateId === candidateId
  );
  const visibleApplicationIds = new Set(applications.map((application) => application.id));
  const submissions = dashboardData.submissions.filter((submission) =>
    visibleApplicationIds.has(submission.applicationId)
  );

  if (dashboardData.source === "demo") {
    const candidateNotes = getDemoCandidateNotes().filter((note) => note.candidateId === candidateId);
    const activity = getDemoActivityEvents(dashboardData.applications, dashboardData.submissions).filter(
      (event) => event.candidateId === candidateId
    );

    return {
      candidate,
      applications,
      candidateNotes,
      feedback: getDemoInterviewFeedback(dashboardData.applications).filter(
        (entry) => entry.candidateId === candidateId
      ),
      activity,
      submissions,
      matches: rankJobsForCandidate(candidate, dashboardData.jobs),
      source: dashboardData.source
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const applicationIds = applications.map((application) => application.id);
    const [notesResult, activityResult, feedbackResult] = await Promise.all([
      supabase
        .from("candidate_notes")
        .select("id, candidate_id, note, author_name, created_at, employee_profiles(full_name), candidates(full_name)")
        .eq("candidate_id", candidateId)
        .order("created_at", { ascending: false }),
      supabase
        .from("recruiting_activity_events")
        .select(
          "id, candidate_id, application_id, requisition_id, event_type, headline, detail, stage_label, actor_name, created_at, employee_profiles(full_name), candidates(full_name), job_requisitions(title)"
        )
        .eq("candidate_id", candidateId)
        .order("created_at", { ascending: false }),
      applicationIds.length > 0
        ? supabase
            .from("recruiting_interview_feedback")
            .select(
              "id, application_id, interviewer_name, recommendation, notes, created_at, candidate_applications(candidate_id, candidates(full_name), job_requisitions(title))"
            )
            .in("application_id", applicationIds)
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [], error: null })
    ]);

    if (notesResult.error || activityResult.error || feedbackResult.error) {
      throw notesResult.error ?? activityResult.error ?? feedbackResult.error;
    }

    return {
      candidate,
      applications,
      candidateNotes: (notesResult.data ?? []).map((row) => mapCandidateNote(row as DbCandidateNoteRow)),
      feedback: (feedbackResult.data ?? []).map((row) =>
        mapInterviewFeedback(row as DbInterviewFeedbackRow)
      ),
      activity: (activityResult.data ?? []).map((row) => mapActivityEvent(row as DbActivityEventRow)),
      submissions,
      matches: rankJobsForCandidate(candidate, dashboardData.jobs),
      source: dashboardData.source
    };
  } catch {
    return {
      candidate,
      applications,
      candidateNotes: [],
      feedback: [],
      activity: [],
      submissions,
      matches: rankJobsForCandidate(candidate, dashboardData.jobs),
      source: dashboardData.source
    };
  }
}

export async function getRecruitingJobDetail(jobId: string): Promise<RecruitingJobDetail | null> {
  const dashboardData = await getRecruitingDashboardData();
  const job = dashboardData.jobs.find((entry) => entry.id === jobId);

  if (!job) {
    return null;
  }

  return {
    job,
    applications: dashboardData.applications.filter(
      (application) => application.requisitionId === jobId
    ),
    notes: dashboardData.jobNotes.filter((note) => note.requisitionId === jobId),
    postings: dashboardData.jobBoardPostings.filter((posting) => posting.requisitionId === jobId),
    matches: rankCandidatesForJob(job, dashboardData.candidates),
    source: dashboardData.source
  };
}

export async function getRecruitingJobShortlists(): Promise<RecruitingJobShortlist[]> {
  const dashboardData = await getRecruitingDashboardData();

  return dashboardData.jobs
    .filter((job) => job.status.toLowerCase() === "open" && !job.archivedAt)
    .map((job) => ({
      jobId: job.id,
      jobTitle: job.title,
      clientName: job.clientName,
      priority: job.priority,
      matches: rankCandidatesForJob(job, dashboardData.candidates)
    }))
    .sort((left, right) => {
      const priorityRank = (priority: string) => {
        switch (priority.toLowerCase()) {
          case "critical":
            return 3;
          case "high":
            return 2;
          case "medium":
            return 1;
          default:
            return 0;
        }
      };

      return priorityRank(right.priority) - priorityRank(left.priority);
    });
}

export async function getRecruitingSubmissionDetail(
  submissionId: string
): Promise<RecruitingSubmissionDetail | null> {
  const dashboardData = await getRecruitingDashboardData();
  const submission = dashboardData.submissions.find((entry) => entry.id === submissionId);

  if (!submission) {
    return null;
  }

  const application =
    dashboardData.applications.find((entry) => entry.id === submission.applicationId) ?? null;
  const candidate =
    dashboardData.candidates.find((entry) => entry.id === application?.candidateId) ?? null;

  if (dashboardData.source === "demo") {
    return {
      submission,
      application,
      candidate,
      relatedActivity: getDemoActivityEvents(dashboardData.applications, dashboardData.submissions).filter(
        (event) =>
          event.applicationId === submission.applicationId
          || event.candidateId === (candidate?.id ?? submission.candidateId)
      ),
      source: dashboardData.source
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("recruiting_activity_events")
      .select(
        "id, candidate_id, application_id, requisition_id, event_type, headline, detail, stage_label, actor_name, created_at, employee_profiles(full_name), candidates(full_name), job_requisitions(title)"
      )
      .eq("application_id", submission.applicationId)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return {
      submission,
      application,
      candidate,
      relatedActivity: (data ?? []).map((row) => mapActivityEvent(row as DbActivityEventRow)),
      source: dashboardData.source
    };
  } catch {
    return {
      submission,
      application,
      candidate,
      relatedActivity: [],
      source: dashboardData.source
    };
  }
}

export async function exportRecruitingSubmissionPacket(submissionId: string) {
  const detail = await getRecruitingSubmissionDetail(submissionId);

  if (!detail || !detail.submission.packetPreview) {
    return null;
  }

  return {
    filename: `${detail.submission.candidateName}-${detail.submission.jobTitle}`
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, "-"),
    content: buildSubmissionPacketExport(detail.submission.packetPreview)
  };
}

export function getRecruitingPipelineSummary(
  applications: RecruitingApplication[],
  stageDefinitions = defaultRecruitingStageDefinitions
): RecruitingStageSummary[] {
  return stageDefinitions.map((definition) => {
    const stageApplications = applications.filter(
      (application) => application.stage.toLowerCase() === definition.label.toLowerCase()
    );

    return {
      stage: definition.label,
      count: stageApplications.length,
      applications: stageApplications,
      interviewerVisible: definition.interviewerVisible,
      colorToken: definition.colorToken
    };
  });
}

function startOfTodayIso() {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now.getTime();
}

export function getRecruitingBoardInsights(
  postings: RecruitingJobBoardPosting[]
): RecruitingBoardInsight[] {
  const today = startOfTodayIso();

  return recruitingBoardProviders.map((provider) => {
    const providerPostings = postings.filter((posting) => posting.providerKey === provider.key);

    return {
      providerKey: provider.key,
      boardName: provider.name,
      liveCount: providerPostings.filter(
        (posting) =>
          (posting.providerStatus ?? posting.postingStatus).toLowerCase() === "live"
          || posting.postingStatus.toLowerCase() === "published"
      ).length,
      expiringSoonCount: providerPostings.filter(
        (posting) =>
          posting.postingStatus.toLowerCase() === "expiring soon"
          || posting.warningFlags.includes("expired")
          || posting.warningFlags.includes("stale")
      ).length,
      draftCount: providerPostings.filter(
        (posting) =>
          posting.postingStatus.toLowerCase() === "draft"
          || posting.postingStatus.toLowerCase() === "queued"
      ).length,
      publishedTodayCount: providerPostings.filter((posting) => {
        if (!posting.publishedAt) {
          return false;
        }

        const publishedTime = new Date(posting.publishedAt).getTime();
        return !Number.isNaN(publishedTime) && publishedTime >= today;
      }).length
    };
  });
}

export function getRecruitingBoardActivityFeed(
  activities: RecruitingBoardActivity[]
) {
  return [...activities].sort(
    (left, right) =>
      new Date(right.activityAt).getTime() - new Date(left.activityAt).getTime()
  );
}

function mapBoardSyncIssue(row: DbBoardSyncRunRow, jobs: RecruitingJob[]): RecruitingBoardSyncIssue {
  const details = row.details ?? {};
  const requisitionId = typeof details.requisitionId === "string" ? details.requisitionId : null;
  const providerKey = typeof details.providerKey === "string" ? details.providerKey : "job-board-network";
  const jobTitle =
    typeof details.jobTitle === "string"
      ? details.jobTitle
      : jobs.find((job) => job.id === requisitionId)?.title ?? null;

  return {
    syncRunId: row.id,
    providerKey,
    boardName: getBoardProviderLabel(providerKey),
    operation: String(details.requestedOperation ?? details.requestedAction ?? "sync"),
    status: row.status,
    requisitionId,
    jobTitle,
    failureReason: row.failure_reason,
    retryCount: row.retry_count ?? 0,
    nextRetryAt: row.next_retry_at,
    startedAt: row.started_at,
    actorEmail: row.actor_email
  };
}

function mapRecruitingOperationJob(row: DbBoardSyncRunRow, jobs: RecruitingJob[]): RecruitingOperationJob {
  const details = row.details ?? {};
  const requisitionId = typeof details.requisitionId === "string" ? details.requisitionId : null;
  const operationType = typeof details.operationType === "string"
    ? details.operationType
    : typeof details.requestedOperation === "string"
      ? details.requestedOperation
      : "board_status_refresh";
  const providerKey = typeof details.providerKey === "string" ? details.providerKey : null;
  const submissionId = typeof details.submissionId === "string" ? details.submissionId : null;
  const importBatchId = typeof details.importBatchId === "string" ? details.importBatchId : null;

  return {
    id: row.id,
    type: operationType as RecruitingOperationJobType,
    status: row.status as RecruitingOperationJob["status"],
    label:
      typeof details.operationLabel === "string"
        ? details.operationLabel
        : getOperationLabel(operationType as RecruitingOperationJobType),
    providerKey,
    requisitionId,
    submissionId,
    importBatchId,
    jobTitle:
      typeof details.jobTitle === "string"
        ? details.jobTitle
        : jobs.find((job) => job.id === requisitionId)?.title ?? null,
    triggerSource: row.trigger_source,
    retryCount: row.retry_count ?? 0,
    failureReason: row.failure_reason,
    nextRetryAt: row.next_retry_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    actorEmail: row.actor_email
  };
}

function mapImportBatch(row: DbImportBatchRow): RecruitingImportBatch {
  return {
    id: row.id,
    entity: row.entity,
    status: row.status as RecruitingImportBatch["status"],
    rowCount: row.row_count ?? 0,
    importedCount: row.imported_count ?? 0,
    failedCount: row.failed_count ?? 0,
    errors: row.errors ?? [],
    createdAt: row.created_at,
    completedAt: row.completed_at,
    actorEmail: row.actor_email,
    syncRunId: row.sync_run_id
  };
}

export async function getRecruitingBoardAutomationData(): Promise<RecruitingBoardAutomationData> {
  const dashboardData = await getRecruitingDashboardData();

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    const providerHealth: RecruitingBoardProviderHealth[] = recruitingBoardProviders.map((provider) => ({
      providerKey: provider.key,
      boardName: provider.name,
      category: provider.category,
      ready: false,
      status: provider.category === "core" ? "planned" : "planned",
      summary:
        provider.category === "core"
          ? `${provider.name} automation needs Supabase service-role and provider credentials.`
          : `${provider.name} remains catalog-visible but not automated in this phase.`,
      livePostings: dashboardData.jobBoardPostings.filter((posting) => posting.providerKey === provider.key).length,
      queuedRuns: 0,
      failedRuns: 0,
      unresolvedWarnings: dashboardData.jobBoardPostings.filter(
        (posting) => posting.providerKey === provider.key && posting.warningFlags.length > 0
      ).length
    }));

    return {
      providerHealth,
      syncIssues: [],
      recentSyncIssues: [],
      operationSummary: {
        queuedCount: 0,
        runningCount: 0,
        failedCount: 0,
        staleCount: 0
      },
      unresolvedNotifications: []
    };
  }

  try {
    const supabase = createSupabaseAdminClient();
    const { data: boardConnection } = await supabase
      .from("integration_connections")
      .select("id")
      .eq("provider_key", "job-board-network")
      .maybeSingle();

    const [syncRunsResult, notificationsResult] = await Promise.all([
      boardConnection
        ? supabase
            .from("sync_runs")
            .select(
              "id, status, started_at, completed_at, trigger_source, retry_count, failure_reason, next_retry_at, actor_email, details"
            )
            .eq("connection_id", boardConnection.id)
            .order("started_at", { ascending: false })
            .limit(25)
        : Promise.resolve({ data: [], error: null }),
      supabase
        .from("platform_notifications")
        .select("id, severity, title, message, source_key, created_at")
        .in("source_key", ["recruiting-ats", "linkedin", "dice", "job-board-network"])
        .is("acknowledged_at", null)
        .order("created_at", { ascending: false })
        .limit(12)
    ]);

    if (syncRunsResult.error || notificationsResult.error) {
      throw syncRunsResult.error ?? notificationsResult.error;
    }

    const syncIssues = (syncRunsResult.data ?? []).map((row) =>
      mapBoardSyncIssue(row as DbBoardSyncRunRow, dashboardData.jobs)
    );
    const providerHealth: RecruitingBoardProviderHealth[] = await Promise.all(
      recruitingBoardProviders.map(async (provider) => {
        const providerStatusResult =
          provider.category === "core"
            ? await getConnectorAdapter("job-board-network")?.execute("job_board_status", {
                providerKey: provider.key
              })
            : null;
        const providerRuns = syncIssues.filter((issue) => issue.providerKey === provider.key);
        const providerPostings = dashboardData.jobBoardPostings.filter(
          (posting) => posting.providerKey === provider.key
        );
        const hasFailures = providerRuns.some((issue) =>
          ["failed", "retrying"].includes(issue.status.toLowerCase())
        );

        return {
          providerKey: provider.key,
          boardName: provider.name,
          category: provider.category,
          ready: Boolean(providerStatusResult?.ok),
          status:
            provider.category === "extended"
              ? "planned"
              : hasFailures
                ? "degraded"
                : providerStatusResult?.status === "completed"
                  ? "healthy"
                  : providerStatusResult?.status === "planned"
                    ? "planned"
                    : "degraded",
          summary:
            provider.category === "extended"
              ? `${provider.name} is visible in the ATS catalog but not automated in this slice.`
              : providerStatusResult?.summary ?? `${provider.name} health is unavailable.`,
          livePostings: providerPostings.filter(
            (posting) => (posting.providerStatus ?? posting.postingStatus).toLowerCase() === "live"
          ).length,
          queuedRuns: providerRuns.filter((issue) =>
            ["queued", "running"].includes(issue.status.toLowerCase())
          ).length,
          failedRuns: providerRuns.filter((issue) =>
            ["failed", "retrying"].includes(issue.status.toLowerCase())
          ).length,
          unresolvedWarnings: providerPostings.filter((posting) => posting.warningFlags.length > 0).length
        };
      })
    );

    return {
      providerHealth,
      syncIssues,
      recentSyncIssues: syncIssues.filter((issue) =>
        ["failed", "retrying", "queued", "running"].includes(issue.status.toLowerCase())
      ),
      operationSummary: {
        queuedCount: syncIssues.filter((issue) => issue.status.toLowerCase() === "queued").length,
        runningCount: syncIssues.filter((issue) =>
          ["running", "retrying"].includes(issue.status.toLowerCase())
        ).length,
        failedCount: syncIssues.filter((issue) => issue.status.toLowerCase() === "failed").length,
        staleCount: dashboardData.jobBoardPostings.filter((posting) =>
          posting.warningFlags.includes("stale") || posting.warningFlags.includes("expired")
        ).length
      },
      unresolvedNotifications: (notificationsResult.data ?? []).map((row) => ({
        id: String(row.id),
        severity: row.severity as "info" | "warning" | "critical",
        title: String(row.title),
        message: String(row.message),
        sourceKey: String(row.source_key),
        createdAt: row.created_at
      }))
    };
  } catch {
    return {
      providerHealth: [],
      syncIssues: [],
      recentSyncIssues: [],
      operationSummary: {
        queuedCount: 0,
        runningCount: 0,
        failedCount: 0,
        staleCount: 0
      },
      unresolvedNotifications: []
    };
  }
}

export async function getRecruitingOperationJobs(): Promise<RecruitingOperationJob[]> {
  const dashboardData = await getRecruitingDashboardData();

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return [];
  }

  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("sync_runs")
      .select(
        "id, status, started_at, completed_at, trigger_source, retry_count, failure_reason, next_retry_at, actor_email, details"
      )
      .contains("details", { sourceFeature: "recruiting-ats" })
      .order("started_at", { ascending: false })
      .limit(40);

    if (error) {
      throw error;
    }

    return (data ?? []).map((row) => mapRecruitingOperationJob(row as DbBoardSyncRunRow, dashboardData.jobs));
  } catch {
    return [];
  }
}

export async function getRecruitingImportBatches(): Promise<RecruitingImportBatch[]> {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return [];
  }

  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("recruiting_import_batches")
      .select("id, entity, status, row_count, imported_count, failed_count, errors, actor_email, sync_run_id, created_at, completed_at")
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      throw error;
    }

    return (data ?? []).map((row) => mapImportBatch(row as DbImportBatchRow));
  } catch {
    return [];
  }
}

export function getRecruitingInterviewerQueue(
  applications: RecruitingApplication[]
): RecruitingInterviewerQueueItem[] {
  const reviewerStages = new Set([
    "review",
    "panel interview",
    "interview",
    "hiring manager review",
    "submitted"
  ]);

  const urgencyRank: Record<RecruitingInterviewerQueueItem["urgency"], number> = {
    high: 2,
    medium: 1
  };

  return applications
    .filter((application) => reviewerStages.has(application.stage.toLowerCase()))
    .map<RecruitingInterviewerQueueItem>((application) => ({
      applicationId: application.id,
      candidateName: application.candidateName,
      jobTitle: application.jobTitle,
      clientName: application.clientName,
      stage: application.stage,
      submissionReady: application.submissionReady,
      urgency:
        application.stage.toLowerCase() === "submitted" || application.submissionReady
          ? "high"
          : "medium"
    }))
    .sort((left, right) => urgencyRank[right.urgency] - urgencyRank[left.urgency]);
}

export async function getRecruitingHealthSummary(): Promise<RecruitingHealthSummary> {
  const [dashboardData, settings, boardAutomationData, operationJobs, importBatches] = await Promise.all([
    getRecruitingDashboardData(),
    getRecruitingSettings(),
    getRecruitingBoardAutomationData(),
    getRecruitingOperationJobs(),
    getRecruitingImportBatches()
  ]);
  const boardHealth = (await getConnectorAdapter("job-board-network")?.getHealthSummary()) ?? {
    status: "planned" as const,
    summary: "Job board network adapter is not registered."
  };

  const stalePostingCount = dashboardData.jobBoardPostings.filter((posting) => {
    if (!posting.expiresAt) {
      return false;
    }

    const expiry = new Date(posting.expiresAt).getTime();
    return !Number.isNaN(expiry) && expiry < Date.now();
  }).length;

  const draftSubmissionCount = dashboardData.submissions.filter(
    (submission) => submission.workflowStatus === "draft"
  ).length;
  const approvalsPendingCount = dashboardData.submissions.filter(
    (submission) => submission.workflowStatus === "in_review"
  ).length;
  const sendFailuresCount = dashboardData.submissions.filter(
    (submission) => Boolean(submission.deliveryError)
  ).length;
  const unresolvedBoardIssueCount =
    boardAutomationData.recentSyncIssues.length +
    dashboardData.jobBoardPostings.filter((posting) => posting.warningFlags.length > 0).length;
  const graphDeliveryResult = await getConnectorAdapter("microsoft-graph")?.getReadiness();
  const queuedOperationCount = operationJobs.filter((job) => job.status === "queued").length;
  const failedOperationCount = operationJobs.filter((job) =>
    ["failed", "retrying"].includes(job.status)
  ).length;
  const unresolvedImportIssueCount = importBatches.filter((batch) => batch.failedCount > 0).length;
  const providerBacklogCount =
    boardAutomationData.operationSummary.queuedCount +
    boardAutomationData.operationSummary.runningCount;

  return {
    boardConnectorStatus:
      unresolvedBoardIssueCount > 0 && boardHealth.status === "healthy"
        ? "degraded"
        : boardHealth.status,
    boardConnectorSummary:
      unresolvedBoardIssueCount > 0
        ? `${boardHealth.summary} ${unresolvedBoardIssueCount} active board issue(s) need attention.`
        : boardHealth.summary,
    settingsConfigured:
      settings.stageDefinitions.length > 0 &&
      settings.submissionTemplates.length > 0 &&
      settings.redactionPresets.length > 0,
    importExportReady: hasSupabaseConfig() && hasSupabaseServiceRole(),
    stalePostingCount,
    unresolvedBoardIssueCount,
    draftSubmissionCount,
    approvalsPendingCount,
    sendFailuresCount,
    queuedOperationCount,
    failedOperationCount,
    unresolvedImportIssueCount,
    providerBacklogCount,
    graphDeliveryReady: Boolean(graphDeliveryResult?.ready),
    draftPersistenceAvailable: true,
    sessionConfigured: hasMicrosoftAuthConfig(),
    recoveryEnabled: true
  };
}

async function createRecruitingActivityEvent(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  input: {
    candidateId: string;
    applicationId?: string | null;
    requisitionId?: string | null;
    actorName?: string | null;
    eventType: RecruitingActivityEvent["eventType"];
    headline: string;
    detail: string;
    stageLabel?: string | null;
  }
) {
  const { error } = await supabase.from("recruiting_activity_events").insert({
    candidate_id: input.candidateId,
    application_id: input.applicationId ?? null,
    requisition_id: input.requisitionId ?? null,
    actor_name: input.actorName || null,
    event_type: input.eventType,
    headline: input.headline,
    detail: input.detail,
    stage_label: input.stageLabel ?? null
  });

  return error;
}

async function getApplicationContext(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  applicationId: string
) {
  const { data, error } = await supabase
    .from("candidate_applications")
    .select("id, stage, requisition_id, candidate_id, candidates(full_name), job_requisitions(title)")
    .eq("id", applicationId)
    .maybeSingle();

  if (error) {
    return { error };
  }

  return {
    error: null,
    data: data as
      | (Pick<DbApplicationRow, "id" | "stage" | "requisition_id" | "candidate_id"> & {
          candidates: { full_name: string }[] | null;
          job_requisitions: { title: string }[] | null;
        })
      | null
  };
}

async function createRecruitingNotification(input: {
  severity: "info" | "warning" | "critical";
  title: string;
  message: string;
  sourceKey: string;
}) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return;
  }

  const supabase = createSupabaseAdminClient();
  await supabase.from("platform_notifications").insert({
    severity: input.severity,
    title: input.title,
    message: input.message,
    source_type: "feature",
    source_key: input.sourceKey
  });
}

function parseCommaSeparatedValues(value: string | null | undefined) {
  return (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function asSubmissionWorkflowStatus(value: string | null | undefined): RecruitingSubmission["workflowStatus"] {
  switch ((value ?? "").toLowerCase()) {
    case "in_review":
      return "in_review";
    case "approved":
      return "approved";
    case "sent":
      return "sent";
    case "returned":
      return "returned";
    default:
      return "draft";
  }
}

function normalizeSubmissionStatus(value: string | null | undefined) {
  const workflowStatus = asSubmissionWorkflowStatus(value);

  switch (workflowStatus) {
    case "in_review":
      return "In Review";
    case "approved":
      return "Approved";
    case "sent":
      return "Sent";
    case "returned":
      return "Returned";
    default:
      return "Draft";
  }
}

function buildSubmissionSummary(input: {
  candidate: RecruitingCandidate | undefined;
  application: RecruitingApplication | undefined;
  summaryOverride?: string | null;
}) {
  if (input.summaryOverride?.trim()) {
    return input.summaryOverride.trim();
  }

  const candidate = input.candidate;
  const application = input.application;

  if (!candidate || !application) {
    return "Candidate summary is not available yet.";
  }

  const parts = [
    `${candidate.fullName} is aligned to ${application.jobTitle}.`,
    candidate.skillsSummary ? `Skills: ${candidate.skillsSummary}.` : null,
    candidate.location ? `Location: ${candidate.location}.` : null,
    candidate.source ? `Source: ${candidate.source}.` : null
  ].filter(Boolean);

  return parts.join(" ");
}

function buildSubmissionPacket(input: {
  candidate: RecruitingCandidate | undefined;
  application: RecruitingApplication | undefined;
  template: { key: string; name: string; tone: string; sections: string[]; defaultRedactions: string[] } | undefined;
  submittedTo?: string | null;
  recruiterNotes?: string | null;
  summaryOverride?: string | null;
  mergedRedactions: string[];
}): RecruitingSubmissionPacket {
  const candidate = input.candidate;
  const application = input.application;
  const summary = buildSubmissionSummary({
    candidate,
    application,
    summaryOverride: input.summaryOverride
  });

  return {
    title: `${candidate?.fullName ?? "Candidate"} for ${application?.jobTitle ?? "Open Role"}`,
    recipientLabel: input.submittedTo?.trim() || "Client Program Office",
    templateKey: input.template?.key ?? null,
    tone: input.template?.tone ?? "concise",
    redactedFields: input.mergedRedactions,
    summary,
    recruiterNotes: input.recruiterNotes?.trim() || null,
    sections: (input.template?.sections ?? ["Profile Summary", "Role Alignment", "Availability"]).map(
      (section) => ({
        heading: section,
        content:
          section === "Profile Summary"
            ? summary
            : section === "Role Alignment"
              ? application
                ? `${candidate?.fullName ?? "Candidate"} is currently aligned to ${application.jobTitle} for ${application.clientName ?? "the client"}.`
                : "Role alignment is pending."
              : section === "Availability"
                ? "Availability to be confirmed with recruiter."
                : section === "Key Skills"
                  ? candidate?.skillsSummary ?? "Skills summary is pending."
                  : input.recruiterNotes?.trim() || "Content to be completed by recruiting."
      })
    )
  };
}

function buildSubmissionPayload(input: {
  candidate: RecruitingCandidate | undefined;
  application: RecruitingApplication | undefined;
  packet: RecruitingSubmissionPacket;
}) {
  return {
    templateKey: input.packet.templateKey,
    tone: input.packet.tone,
    candidateSummary: input.candidate
      ? {
          fullName: input.candidate.fullName,
          source: input.candidate.source,
          location: input.candidate.location,
          skillsSummary: input.candidate.skillsSummary,
          ownerName: input.candidate.ownerName
        }
      : null,
    applicationSummary: input.application
      ? {
          jobTitle: input.application.jobTitle,
          clientName: input.application.clientName,
          stage: input.application.stage
        }
      : null,
    summary: input.packet.summary,
    recruiterNotes: input.packet.recruiterNotes,
    sections: input.packet.sections
  } satisfies Record<string, unknown>;
}

function buildSubmissionEmailHtml(packet: RecruitingSubmissionPacket) {
  const sections = packet.sections
    .map(
      (section) =>
        `<h3>${section.heading}</h3><p>${section.content.replaceAll("\n", "<br />")}</p>`
    )
    .join("");

  const redactions = packet.redactedFields.length > 0
    ? `<p><strong>Redactions applied:</strong> ${packet.redactedFields.join(", ")}</p>`
    : "";
  const notes = packet.recruiterNotes
    ? `<p><strong>Recruiter notes:</strong> ${packet.recruiterNotes.replaceAll("\n", "<br />")}</p>`
    : "";

  return `<div><h2>${packet.title}</h2><p>${packet.summary}</p>${sections}${notes}${redactions}</div>`;
}

function buildSubmissionPacketExport(packet: RecruitingSubmissionPacket) {
  const sections = packet.sections
    .map((section) => `${section.heading}\n${section.content}`)
    .join("\n\n");

  return [
    packet.title,
    `Recipient: ${packet.recipientLabel}`,
    `Tone: ${packet.tone}`,
    packet.redactedFields.length > 0
      ? `Redactions: ${packet.redactedFields.join(", ")}`
      : "Redactions: None",
    "",
    packet.summary,
    "",
    sections,
    packet.recruiterNotes ? `\n\nRecruiter Notes\n${packet.recruiterNotes}` : ""
  ].join("\n");
}

async function ensureJobBoardConnection(
  supabase: ReturnType<typeof createSupabaseAdminClient>
) {
  const { data, error } = await supabase
    .from("integration_connections")
    .upsert(
      {
        provider_key: "job-board-network",
        display_name: "Job Board Network",
        status: "ready",
        config: {
          automatedProviders: ["linkedin", "dice"]
        }
      },
      {
        onConflict: "provider_key"
      }
    )
    .select("id")
    .single();

  if (error || !data) {
    throw error ?? new Error("Job board integration connection could not be created.");
  }

  return String(data.id);
}

async function createBoardSyncRun(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  input: {
    requestedOperation: string;
    providerKey: string;
    requisitionId: string;
    jobTitle: string;
    actorEmail?: string | null;
    triggerSource?: string;
    retryCount?: number;
  }
) {
  const connectionId = await ensureJobBoardConnection(supabase);
  const { data, error } = await supabase
    .from("sync_runs")
    .insert({
      connection_id: connectionId,
      status: "queued",
      started_at: new Date().toISOString(),
      trigger_source: input.triggerSource ?? "manual",
      retry_count: input.retryCount ?? 0,
      actor_email: input.actorEmail ?? null,
      details: {
        sourceFeature: "recruiting-ats",
        operationType:
          input.requestedOperation === "publish_job"
            ? "board_publish"
            : input.requestedOperation === "refresh_job_board_status"
              ? "board_status_refresh"
              : input.requestedOperation === "ingest_job_board_applicants"
                ? "board_applicant_ingestion"
                : "board_expiry_check",
        operationLabel:
          input.requestedOperation === "publish_job"
            ? "Board publish"
            : input.requestedOperation === "refresh_job_board_status"
              ? "Board status refresh"
              : input.requestedOperation === "ingest_job_board_applicants"
                ? "Board applicant ingestion"
                : "Board expiry check",
        requestedOperation: input.requestedOperation,
        providerKey: input.providerKey,
        requisitionId: input.requisitionId,
        jobTitle: input.jobTitle
      }
    })
    .select("id")
    .single();

  if (error || !data) {
    throw error ?? new Error("Board sync run could not be created.");
  }

  return String(data.id);
}

async function createRecruitingOperationsConnection(
  supabase: ReturnType<typeof createSupabaseAdminClient>
) {
  const { data, error } = await supabase
    .from("integration_connections")
    .upsert(
      {
        provider_key: "recruiting-ats",
        display_name: "Recruiting ATS Operations",
        status: "ready",
        config: {
          jobTypes: ["imports", "submission_delivery_retry"]
        }
      },
      {
        onConflict: "provider_key"
      }
    )
    .select("id")
    .single();

  if (error || !data) {
    throw error ?? new Error("Recruiting ATS operations connection could not be created.");
  }

  return String(data.id);
}

function getOperationLabel(type: RecruitingOperationJobType) {
  switch (type) {
    case "jobs_csv_import":
      return "Jobs CSV import";
    case "candidates_csv_import":
      return "Candidates CSV import";
    case "board_publish":
      return "Board publish";
    case "board_status_refresh":
      return "Board status refresh";
    case "board_applicant_ingestion":
      return "Board applicant ingestion";
    case "board_expiry_check":
      return "Board expiry check";
    case "submission_delivery_retry":
      return "Submission delivery retry";
    default:
      return "ATS operation";
  }
}

async function createRecruitingOperationSyncRun(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  input: {
    type: RecruitingOperationJobType;
    actorEmail?: string | null;
    triggerSource?: string;
    retryCount?: number;
    details?: Record<string, unknown>;
  }
) {
  const isBoardType = input.type.startsWith("board_");
  const connectionId = isBoardType
    ? await ensureJobBoardConnection(supabase)
    : await createRecruitingOperationsConnection(supabase);
  const { data, error } = await supabase
    .from("sync_runs")
    .insert({
      connection_id: connectionId,
      status: "queued",
      started_at: new Date().toISOString(),
      trigger_source: input.triggerSource ?? "manual",
      retry_count: input.retryCount ?? 0,
      actor_email: input.actorEmail ?? null,
      details: {
        ...(input.details ?? {}),
        sourceFeature: "recruiting-ats",
        operationType: input.type,
        operationLabel: getOperationLabel(input.type)
      }
    })
    .select("id")
    .single();

  if (error || !data) {
    throw error ?? new Error("ATS operation job could not be created.");
  }

  return String(data.id);
}

async function finalizeBoardSyncRun(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  input: {
    syncRunId: string;
    status: "completed" | "failed" | "planned" | "running" | "queued";
    summary: string;
    details?: Record<string, unknown>;
    retryCount?: number;
    failureReason?: string | null;
    nextRetryAt?: string | null;
    startedAt?: string | null;
    completedAt?: string | null;
  }
) {
  await supabase
    .from("sync_runs")
    .update({
      status: input.status,
      started_at: input.startedAt ?? undefined,
      completed_at:
        input.status === "running" || input.status === "queued"
          ? null
          : input.completedAt ?? new Date().toISOString(),
      failure_reason: input.failureReason ?? null,
      next_retry_at: input.nextRetryAt ?? null,
      retry_count: input.retryCount ?? 0,
      details: {
        ...(input.details ?? {}),
        summary: input.summary
      }
    })
    .eq("id", input.syncRunId);
}

async function insertBoardActivityEvents(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  input: {
    syncRunId: string;
    requisitionId: string;
    providerKey: string;
    boardName: string;
    activities: Array<{
      activityType: RecruitingBoardActivity["activityType"];
      headline: string;
      detail?: string;
      occurredAt: string;
      candidateName?: string;
      applicationStage?: string;
      externalActivityId?: string;
      dedupeKey?: string;
    }>;
    rawPayload?: Record<string, unknown>;
  }
) {
  if (input.activities.length === 0) {
    return;
  }

  const rows = input.activities.map((activity) => ({
    requisition_id: input.requisitionId,
    provider_key: input.providerKey,
    board_name: input.boardName,
    activity_type: activity.activityType,
    headline: activity.headline,
    detail: activity.detail ?? null,
    candidate_name: activity.candidateName ?? null,
    application_stage: activity.applicationStage ?? null,
    occurred_at: activity.occurredAt,
    external_activity_id: activity.externalActivityId ?? null,
    dedupe_key:
      activity.dedupeKey
      ?? `${input.providerKey}:${input.requisitionId}:${activity.activityType}:${activity.occurredAt}`,
    sync_run_id: input.syncRunId,
    raw_payload: input.rawPayload ?? {}
  }));

  await supabase.from("job_board_activity_events").upsert(rows, {
    onConflict: "provider_key,dedupe_key"
  });
}

async function upsertBoardPostingAutomationState(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  input: {
    syncRunId: string;
    requisitionId: string;
    providerKey: string;
    boardName: string;
    posting: Record<string, unknown>;
  }
) {
  const warningFlags = Array.isArray(input.posting.warningFlags)
    ? input.posting.warningFlags.map((value) => String(value))
    : [];
  const publishedAt =
    typeof input.posting.publishedAt === "string" ? input.posting.publishedAt : null;
  const expiresAt =
    typeof input.posting.expiresAt === "string" ? input.posting.expiresAt : null;

  const row = {
    requisition_id: input.requisitionId,
    provider_key: input.providerKey,
    board_name: input.boardName,
    posting_status: String(input.posting.postingStatus ?? "Queued"),
    external_posting_id:
      typeof input.posting.externalPostingId === "string"
        ? input.posting.externalPostingId
        : null,
    provider_status:
      typeof input.posting.providerStatus === "string" ? input.posting.providerStatus : null,
    raw_provider_status:
      typeof input.posting.rawProviderStatus === "string"
        ? input.posting.rawProviderStatus
        : null,
    last_synced_at: new Date().toISOString(),
    last_ingested_at:
      typeof input.posting.lastIngestedAt === "string" ? input.posting.lastIngestedAt : null,
    sync_cursor: typeof input.posting.syncCursor === "string" ? input.posting.syncCursor : null,
    warning_flags: warningFlags,
    latest_sync_run_id: input.syncRunId,
    last_error: typeof input.posting.lastError === "string" ? input.posting.lastError : null,
    published_at: publishedAt,
    expires_at: expiresAt,
    publish_url: typeof input.posting.publishUrl === "string" ? input.posting.publishUrl : null
  };

  await supabase.from("job_board_postings").upsert(row, {
    onConflict: "requisition_id,provider_key"
  });
}

async function findExistingCandidateByBoardApplicant(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  applicant: {
    fullName: string;
    email?: string;
  }
) {
  if (applicant.email?.trim()) {
    const { data } = await supabase
      .from("candidates")
      .select("id")
      .eq("email", applicant.email.trim())
      .maybeSingle();

    if (data?.id) {
      return String(data.id);
    }
  }

  const { data } = await supabase
    .from("candidates")
    .select("id")
    .eq("full_name", applicant.fullName)
    .maybeSingle();

  return data?.id ? String(data.id) : null;
}

async function upsertBoardApplicant(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  input: {
    requisitionId: string;
    providerKey: string;
    boardName: string;
    jobTitle: string;
    syncRunId: string;
    applicant: {
      externalApplicantId: string;
      fullName: string;
      email?: string;
      phone?: string;
      location?: string;
      skillsSummary?: string;
      candidateStatus?: string;
    };
  }
) {
  const candidateId =
    (await findExistingCandidateByBoardApplicant(supabase, input.applicant)) ?? undefined;
  const candidatePayload = {
    id: candidateId,
    full_name: input.applicant.fullName,
    email: input.applicant.email ?? null,
    phone: input.applicant.phone ?? null,
    source: input.boardName,
    location: input.applicant.location ?? null,
    skills_summary: input.applicant.skillsSummary ?? null,
    candidate_status: input.applicant.candidateStatus ?? "Active",
    owner_name: "Board Automation",
    source_provider_key: input.providerKey,
    source_metadata: {
      externalApplicantId: input.applicant.externalApplicantId,
      syncRunId: input.syncRunId
    }
  };
  const candidateMutation = candidateId
    ? supabase.from("candidates").upsert(candidatePayload, { onConflict: "id" })
    : input.applicant.email?.trim()
      ? supabase.from("candidates").upsert(candidatePayload, { onConflict: "email" })
      : supabase.from("candidates").insert({
          ...candidatePayload,
          id: undefined
        });
  const { data: candidateRow, error: candidateError } = await candidateMutation
    .select("id")
    .single();

  if (candidateError || !candidateRow) {
    throw candidateError ?? new Error("Board applicant could not be upserted.");
  }

  const { data: applicationRow, error: applicationError } = await supabase
    .from("candidate_applications")
    .upsert(
      {
        requisition_id: input.requisitionId,
        candidate_id: candidateRow.id,
        stage: "Pipeline",
        submission_ready: false,
        source_provider_key: input.providerKey,
        ingestion_metadata: {
          syncRunId: input.syncRunId,
          externalApplicantId: input.applicant.externalApplicantId
        }
      },
      {
        onConflict: "requisition_id,candidate_id"
      }
    )
    .select("id")
    .single();

  if (applicationError || !applicationRow) {
    throw applicationError ?? new Error("Board applicant application could not be upserted.");
  }

  const activityError = await createRecruitingActivityEvent(supabase, {
    candidateId: String(candidateRow.id),
    applicationId: String(applicationRow.id),
    requisitionId: input.requisitionId,
    actorName: `${input.boardName} automation`,
    eventType: "application_created",
    headline: "Applicant ingested from job board",
    detail: `${input.applicant.fullName} was imported from ${input.boardName} and added to the ATS pipeline.`,
    stageLabel: "Pipeline"
  });

  if (activityError) {
    await createRecruitingNotification({
      severity: "warning",
      title: "ATS applicant ingestion saved with timeline gap",
      message: `${input.applicant.fullName} was imported from ${input.boardName}, but the recruiting activity timeline could not be updated.`,
      sourceKey: input.providerKey
    });
  }

  return {
    candidateId: String(candidateRow.id),
    applicationId: String(applicationRow.id)
  };
}

function csvEscape(value: unknown) {
  const stringValue = String(value ?? "");

  if (stringValue.includes(",") || stringValue.includes("\"") || stringValue.includes("\n")) {
    return `"${stringValue.replaceAll("\"", "\"\"")}"`;
  }

  return stringValue;
}

function parseCsvText(text: string) {
  const lines = text
    .split(/\r?\n/g)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      headers: [] as string[],
      rows: [] as Record<string, string>[]
    };
  }

  const headers = lines[0].split(",").map((header) => header.trim());
  const rows = lines.slice(1).map((line) => {
    const values = line.split(",").map((value) => value.trim());

    return headers.reduce<Record<string, string>>((result, header, index) => {
      result[header] = values[index] ?? "";
      return result;
    }, {});
  });

  return { headers, rows };
}

export async function createRecruitingJob(input: RecruitingJobInput) {
  const parsed = jobSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the job values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving jobs."
    };
  }

  const supabase = createSupabaseAdminClient();
  const payload = {
    internal_job_id: parsed.data.internalJobId || null,
    title: parsed.data.title,
    client_name: parsed.data.clientName || null,
    department: parsed.data.department || null,
    location: parsed.data.location || null,
    priority: normalizeRecruitingPriority(parsed.data.priority),
    status: parsed.data.status || "Open",
    description: parsed.data.description || null
  };

  const { error } = await supabase.from("job_requisitions").insert(payload);

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  return {
    ok: true as const,
    message: `Saved job ${parsed.data.title}.`
  };
}

export async function updateRecruitingJob(input: RecruitingJobUpdateInput) {
  const parsed = jobSchema.extend({
    jobId: z.string().uuid("Select a valid job requisition.")
  }).safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the job values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before updating jobs."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("job_requisitions")
    .update({
      internal_job_id: parsed.data.internalJobId || null,
      title: parsed.data.title,
      client_name: parsed.data.clientName || null,
      department: parsed.data.department || null,
      location: parsed.data.location || null,
      priority: normalizeRecruitingPriority(parsed.data.priority),
      status: parsed.data.status || "Open",
      description: parsed.data.description || null
    })
    .eq("id", parsed.data.jobId);

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  return {
    ok: true as const,
    message: `Updated job ${parsed.data.title}.`
  };
}

export async function archiveRecruitingJob(input: RecruitingJobArchiveInput) {
  const parsed = z
    .object({
      jobId: z.string().uuid("Select a valid job requisition.")
    })
    .safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Select a valid job requisition."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before archiving jobs."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("job_requisitions")
    .update({
      status: "Archived",
      archived_at: new Date().toISOString()
    })
    .eq("id", parsed.data.jobId);

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  await createRecruitingNotification({
    severity: "warning",
    title: "ATS job archived",
    message: `Requisition ${parsed.data.jobId} was archived from the recruiting module.`,
    sourceKey: "recruiting-ats"
  });

  return {
    ok: true as const,
    message: "Archived job requisition."
  };
}

export async function createRecruitingCandidate(input: RecruitingCandidateInput) {
  const parsed = candidateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the candidate values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving candidates."
    };
  }

  const supabase = createSupabaseAdminClient();
  const payload = {
    full_name: parsed.data.fullName,
    email: parsed.data.email || null,
    phone: parsed.data.phone || null,
    source: parsed.data.source || null,
    location: parsed.data.location || null,
    skills_summary: parsed.data.skillsSummary || null,
    resume_url: parsed.data.resumeUrl || null,
    resume_file_name: parsed.data.resumeFileName || null,
    candidate_status: parsed.data.candidateStatus || "Active",
    owner_name: parsed.data.ownerName || null,
    profile_freshness_days: 0
  };

  const { error } = await supabase.from("candidates").insert(payload);

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  return {
    ok: true as const,
    message: `Saved candidate ${parsed.data.fullName}.`
  };
}

export async function updateRecruitingCandidate(input: RecruitingCandidateUpdateInput) {
  const parsed = candidateSchema
    .extend({
      candidateId: z.string().uuid("Select a valid candidate."),
      profileFreshnessDays: z.string().trim().optional()
    })
    .safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the candidate values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before updating candidates."
    };
  }

  const freshnessValue = parsed.data.profileFreshnessDays?.trim();
  const profileFreshnessDays = freshnessValue
    ? Number.parseInt(freshnessValue, 10)
    : null;

  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("candidates")
    .update({
      full_name: parsed.data.fullName,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      source: parsed.data.source || null,
      location: parsed.data.location || null,
      skills_summary: parsed.data.skillsSummary || null,
      resume_url: parsed.data.resumeUrl || null,
      resume_file_name: parsed.data.resumeFileName || null,
      candidate_status: parsed.data.candidateStatus || "Active",
      owner_name: parsed.data.ownerName || null,
      profile_freshness_days:
        Number.isNaN(profileFreshnessDays ?? Number.NaN) ? null : profileFreshnessDays
    })
    .eq("id", parsed.data.candidateId);

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  return {
    ok: true as const,
    message: `Updated candidate ${parsed.data.fullName}.`
  };
}

export async function createRecruitingApplication(input: RecruitingApplicationInput) {
  const parsed = applicationSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Select a valid job and candidate."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving applications."
    };
  }

  const supabase = createSupabaseAdminClient();
  const payload = {
    requisition_id: parsed.data.requisitionId,
    candidate_id: parsed.data.candidateId,
    stage: parsed.data.stage || "Pipeline",
    submission_ready: false
  };

  const { data, error } = await supabase
    .from("candidate_applications")
    .insert(payload)
    .select("id, requisition_id, candidate_id, stage")
    .single();

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  const activityError = await createRecruitingActivityEvent(supabase, {
    candidateId: parsed.data.candidateId,
    applicationId: data.id,
    requisitionId: parsed.data.requisitionId,
    eventType: "application_created",
    headline: "Added to ATS pipeline",
    detail: "Candidate was added to the recruiting workflow for this requisition.",
    stageLabel: data.stage
  });

  if (activityError) {
    return {
      ok: true as const,
      message: "Saved application to the ATS pipeline, but the activity timeline could not be updated yet."
    };
  }

  return {
    ok: true as const,
    message: "Saved application to the ATS pipeline."
  };
}

export async function createRecruitingJobNote(input: RecruitingJobNoteInput) {
  const parsed = noteSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the note values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving job notes."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("job_notes").insert({
    requisition_id: parsed.data.requisitionId,
    author_name: parsed.data.authorName || null,
    note: parsed.data.note
  });

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  return {
    ok: true as const,
    message: "Saved job activity note."
  };
}

export async function createRecruitingCandidateNote(input: RecruitingCandidateNoteInput) {
  const parsed = candidateNoteSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the note values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving recruiter notes."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("candidate_notes").insert({
    candidate_id: parsed.data.candidateId,
    author_name: parsed.data.authorName || null,
    note: parsed.data.note
  });

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  const activityError = await createRecruitingActivityEvent(supabase, {
    candidateId: parsed.data.candidateId,
    actorName: parsed.data.authorName || null,
    eventType: "candidate_note",
    headline: "Recruiter note added",
    detail: parsed.data.note
  });

  if (activityError) {
    return {
      ok: true as const,
      message: "Saved recruiter note, but the activity timeline could not be updated yet."
    };
  }

  return {
    ok: true as const,
    message: "Saved recruiter note."
  };
}

export async function updateRecruitingApplicationStage(
  input: RecruitingApplicationStageChangeInput
) {
  const parsed = stageChangeSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the stage change values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before changing stages."
    };
  }

  const supabase = createSupabaseAdminClient();
  const contextResult = await getApplicationContext(supabase, parsed.data.applicationId);

  if (contextResult.error || !contextResult.data) {
    return {
      ok: false as const,
      message: contextResult.error?.message ?? "Application not found."
    };
  }

  const previousStage = contextResult.data.stage;
  const { error } = await supabase
    .from("candidate_applications")
    .update({
      stage: parsed.data.stage,
      interviewer_owner: parsed.data.actorName || null,
      last_stage_change_at: new Date().toISOString()
    })
    .eq("id", parsed.data.applicationId);

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  const jobTitle = contextResult.data.job_requisitions?.[0]?.title ?? "the role";
  const detail = parsed.data.note?.trim()
    ? parsed.data.note
    : `Stage moved from ${previousStage} to ${parsed.data.stage} for ${jobTitle}.`;
  const activityError = await createRecruitingActivityEvent(supabase, {
    candidateId: contextResult.data.candidate_id,
    applicationId: parsed.data.applicationId,
    requisitionId: contextResult.data.requisition_id,
    actorName: parsed.data.actorName || null,
    eventType: "stage_changed",
    headline: `Moved to ${parsed.data.stage}`,
    detail,
    stageLabel: parsed.data.stage
  });

  if (activityError) {
    return {
      ok: true as const,
      message: `Updated application stage from ${previousStage} to ${parsed.data.stage}, but the activity timeline could not be updated yet.`
    };
  }

  return {
    ok: true as const,
    message: `Updated application stage from ${previousStage} to ${parsed.data.stage}.`
  };
}

export async function createRecruitingInterviewFeedback(
  input: RecruitingInterviewFeedbackInput
) {
  const parsed = interviewFeedbackSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the feedback values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving interview feedback."
    };
  }

  const supabase = createSupabaseAdminClient();
  const contextResult = await getApplicationContext(supabase, parsed.data.applicationId);

  if (contextResult.error || !contextResult.data) {
    return {
      ok: false as const,
      message: contextResult.error?.message ?? "Application not found."
    };
  }

  const { error } = await supabase.from("recruiting_interview_feedback").insert({
    application_id: parsed.data.applicationId,
    interviewer_name: parsed.data.interviewerName,
    recommendation: parsed.data.recommendation,
    notes: parsed.data.notes
  });

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  const stageName = contextResult.data.stage;
  const activityError = await createRecruitingActivityEvent(supabase, {
    candidateId: contextResult.data.candidate_id,
    applicationId: parsed.data.applicationId,
    requisitionId: contextResult.data.requisition_id,
    actorName: parsed.data.interviewerName,
    eventType: "candidate_note",
    headline: `Interview feedback: ${parsed.data.recommendation}`,
    detail: parsed.data.notes,
    stageLabel: stageName
  });

  if (activityError) {
    return {
      ok: true as const,
      message: "Saved interview feedback, but the activity timeline could not be updated yet."
    };
  }

  return {
    ok: true as const,
    message: "Saved interview feedback."
  };
}

export async function createRecruitingJobBoardPosting(input: RecruitingJobBoardPostingInput) {
  const parsed = jobBoardPostingSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the job board values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving board postings."
    };
  }

  const supabase = createSupabaseAdminClient();
  const provider = parsed.data.providerKey
    ? getBoardProvider(parsed.data.providerKey)
    : undefined;
  const { error } = await supabase.from("job_board_postings").insert({
    requisition_id: parsed.data.requisitionId,
    provider_key: parsed.data.providerKey || normalize(parsed.data.boardName),
    board_name: parsed.data.boardName,
    posting_status: parsed.data.postingStatus || "Draft",
    provider_status: normalize(parsed.data.postingStatus || "Draft"),
    raw_provider_status: (parsed.data.postingStatus || "Draft").toUpperCase().replaceAll(/\s+/g, "_"),
    warning_flags: [],
    expires_at: parsed.data.expiresAt || null,
    publish_url: provider
      ? buildPublishUrl(provider.key, parsed.data.requisitionId)
      : null
  });

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  return {
    ok: true as const,
    message: "Saved job board posting."
  };
}

async function executeRecruitingBoardOperation(input: {
  requisitionId: string;
  providerKey: string;
  requestedOperation:
    | "publish_job"
    | "refresh_job_board_status"
    | "ingest_job_board_activity"
    | "ingest_job_board_applicants"
    | "expire_job_board_posting";
  actorEmail?: string | null;
  retryCount?: number;
  syncRunId?: string;
}) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before board automation can run."
    };
  }

  const provider = getBoardProvider(input.providerKey);
  if (!provider) {
    return {
      ok: false as const,
      message: `Provider ${input.providerKey} is not supported.`
    };
  }

  if (provider.category !== "core") {
    return {
      ok: false as const,
      message: `${provider.name} remains catalog-visible but is not automated in this phase.`
    };
  }

  const supabase = createSupabaseAdminClient();
  const [{ data: jobRow, error: jobError }, { data: existingPosting }] = await Promise.all([
    supabase
      .from("job_requisitions")
      .select("id, title")
      .eq("id", input.requisitionId)
      .maybeSingle(),
    supabase
      .from("job_board_postings")
      .select("id, expires_at, posting_status, warning_flags")
      .eq("requisition_id", input.requisitionId)
      .eq("provider_key", input.providerKey)
      .maybeSingle()
  ]);

  if (jobError || !jobRow) {
    return {
      ok: false as const,
      message: jobError?.message ?? "Job requisition not found for board automation."
    };
  }

  const syncRunId = input.syncRunId
    ?? await createBoardSyncRun(supabase, {
      requestedOperation: input.requestedOperation,
      providerKey: input.providerKey,
      requisitionId: input.requisitionId,
      jobTitle: String(jobRow.title),
      actorEmail: input.actorEmail ?? null,
      retryCount: input.retryCount ?? 0
    });

  await finalizeBoardSyncRun(supabase, {
    syncRunId,
    status: "running",
    summary: `${provider.name} ${input.requestedOperation.replaceAll("_", " ")} started.`,
    retryCount: input.retryCount ?? 0,
    details: {
      providerKey: input.providerKey,
      requisitionId: input.requisitionId,
      requestedOperation: input.requestedOperation,
      operationType:
        input.requestedOperation === "publish_job"
          ? "board_publish"
          : input.requestedOperation === "refresh_job_board_status"
            ? "board_status_refresh"
            : input.requestedOperation === "ingest_job_board_applicants"
              ? "board_applicant_ingestion"
              : "board_expiry_check",
      jobTitle: String(jobRow.title)
    }
  });

  const adapter = getConnectorAdapter("job-board-network");
  const result = await adapter?.execute(input.requestedOperation, {
    providerKey: input.providerKey,
    requisitionId: input.requisitionId,
    jobTitle: String(jobRow.title),
    expiresAt: existingPosting?.expires_at
  });

  if (!result) {
    await finalizeBoardSyncRun(supabase, {
      syncRunId,
      status: "failed",
      summary: "Job board adapter is not registered.",
      failureReason: "Job board adapter is not registered.",
      retryCount: input.retryCount ?? 0,
      details: {
        providerKey: input.providerKey,
        requisitionId: input.requisitionId,
        requestedOperation: input.requestedOperation,
        jobTitle: String(jobRow.title)
      }
    });

    return {
      ok: false as const,
      message: "Job board adapter is not registered."
    };
  }

  const details = result.details ?? {};
  const posting = typeof details.posting === "object" && details.posting ? details.posting as Record<string, unknown> : null;
  const activities = Array.isArray(details.activities)
    ? details.activities as Array<{
        activityType: RecruitingBoardActivity["activityType"];
        headline: string;
        detail?: string;
        occurredAt: string;
        candidateName?: string;
        applicationStage?: string;
        externalActivityId?: string;
        dedupeKey?: string;
      }>
    : [];
  const applicants = Array.isArray(details.applicants)
    ? details.applicants as Array<{
        externalApplicantId: string;
        fullName: string;
        email?: string;
        phone?: string;
        location?: string;
        skillsSummary?: string;
        candidateStatus?: string;
      }>
    : [];
  const failureReason = result.ok ? null : result.summary;
  const nextRetryAt =
    !result.ok
      ? new Date(Date.now() + Math.min((input.retryCount ?? 0) + 1, 3) * 15 * 60 * 1000).toISOString()
      : null;

  await finalizeBoardSyncRun(supabase, {
    syncRunId,
    status: result.status,
    summary: result.summary,
    failureReason,
    nextRetryAt,
    retryCount: input.retryCount ?? 0,
    details: {
      ...details,
      providerKey: input.providerKey,
      requisitionId: input.requisitionId,
      requestedOperation: input.requestedOperation,
      jobTitle: String(jobRow.title)
    }
  });

  await supabase
    .from("integration_connections")
    .update({
      status: result.ok ? "ready" : result.status === "planned" ? "planned" : "error"
    })
    .eq("provider_key", "job-board-network");

  if (posting) {
    await upsertBoardPostingAutomationState(supabase, {
      syncRunId,
      requisitionId: input.requisitionId,
      providerKey: input.providerKey,
      boardName: provider.name,
      posting: {
        ...posting,
        lastError: failureReason
      }
    });
  } else if (existingPosting?.id && !result.ok) {
    const warningFlags = Array.isArray(existingPosting.warning_flags)
      ? [...new Set([...existingPosting.warning_flags, "sync_failed"])]
      : ["sync_failed"];
    await supabase
      .from("job_board_postings")
      .update({
        latest_sync_run_id: syncRunId,
        last_synced_at: new Date().toISOString(),
        last_error: result.summary,
        warning_flags: warningFlags
      })
      .eq("id", existingPosting.id);
  }

  if (activities.length > 0) {
    await insertBoardActivityEvents(supabase, {
      syncRunId,
      requisitionId: input.requisitionId,
      providerKey: input.providerKey,
      boardName: provider.name,
      activities,
      rawPayload: details
    });
  }

  if (applicants.length > 0) {
    for (const applicant of applicants) {
      await upsertBoardApplicant(supabase, {
        requisitionId: input.requisitionId,
        providerKey: input.providerKey,
        boardName: provider.name,
        jobTitle: String(jobRow.title),
        syncRunId,
        applicant
      });
    }

    await supabase
      .from("job_board_postings")
      .update({
        last_ingested_at: new Date().toISOString(),
        latest_sync_run_id: syncRunId
      })
      .eq("requisition_id", input.requisitionId)
      .eq("provider_key", input.providerKey);
  }

  if (!result.ok) {
    await createRecruitingNotification({
      severity: "critical",
      title: `${provider.name} board automation failed`,
      message: result.summary,
      sourceKey: input.providerKey
    });
  } else if (input.requestedOperation === "expire_job_board_posting") {
    await createRecruitingNotification({
      severity: "warning",
      title: `${provider.name} posting expired`,
      message: `${jobRow.title} is expired on ${provider.name}.`,
      sourceKey: input.providerKey
    });
  } else if (input.requestedOperation === "ingest_job_board_applicants" && applicants.length === 0) {
    await createRecruitingNotification({
      severity: "warning",
      title: `${provider.name} applicant ingestion returned no applicants`,
      message: `${jobRow.title} synced successfully, but no applicants were returned.`,
      sourceKey: input.providerKey
    });
  }

  return {
    ok: result.ok as boolean,
    message: result.summary
  };
}

async function queueAndRunRecruitingBoardOperation(input: {
  requisitionId: string;
  providerKey: string;
  requestedOperation:
    | "publish_job"
    | "refresh_job_board_status"
    | "ingest_job_board_activity"
    | "ingest_job_board_applicants"
    | "expire_job_board_posting";
  actorEmail?: string | null;
  retryCount?: number;
}) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before ATS operations can run."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { data: jobRow } = await supabase
    .from("job_requisitions")
    .select("id, title")
    .eq("id", input.requisitionId)
    .maybeSingle();

  const syncRunId = await createRecruitingOperationSyncRun(supabase, {
    type:
      input.requestedOperation === "publish_job"
        ? "board_publish"
        : input.requestedOperation === "refresh_job_board_status"
          ? "board_status_refresh"
          : input.requestedOperation === "ingest_job_board_applicants"
            ? "board_applicant_ingestion"
            : "board_expiry_check",
    actorEmail: input.actorEmail ?? null,
    retryCount: input.retryCount ?? 0,
    details: {
      providerKey: input.providerKey,
      requisitionId: input.requisitionId,
      requestedOperation: input.requestedOperation,
      jobTitle: jobRow?.title ?? null
    }
  });

  const result = await executeRecruitingBoardOperation({
    ...input,
    syncRunId
  });

  return {
    ok: result.ok,
    syncRunId,
    message: result.message
  };
}

export async function publishRecruitingJobToBoards(input: RecruitingBulkPublishInput & {
  actorEmail?: string | null;
}) {
  const parsed = bulkPublishSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Select valid boards and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before publishing jobs."
    };
  }

  const providers = parsed.data.providerKeys
    .map((providerKey) => getBoardProvider(providerKey))
    .filter((provider): provider is RecruitingBoardProvider => Boolean(provider));

  if (providers.length === 0) {
    return {
      ok: false as const,
      message: "Select at least one supported board."
    };
  }

  const results = await Promise.all(
    providers.map((provider) =>
      queueAndRunRecruitingBoardOperation({
        requisitionId: parsed.data.requisitionId,
        providerKey: provider.key,
        requestedOperation: "publish_job",
        actorEmail: input.actorEmail ?? null
      })
    )
  );

  const failures = results.filter((result) => !result.ok);

  return {
    ok: failures.length === 0,
    message:
      failures.length === 0
        ? `Queued and completed publishing for ${providers.map((provider) => provider.name).join(", ")}.`
        : failures[0]?.message ?? "One or more publishing operations failed."
  };
}

export async function refreshRecruitingJobBoardStatus(input: {
  requisitionId: string;
  providerKey: string;
  actorEmail?: string | null;
}) {
  return queueAndRunRecruitingBoardOperation({
    requisitionId: input.requisitionId,
    providerKey: input.providerKey,
    requestedOperation: "refresh_job_board_status",
    actorEmail: input.actorEmail ?? null
  });
}

export async function ingestRecruitingJobBoardApplicants(input: {
  requisitionId: string;
  providerKey: string;
  actorEmail?: string | null;
}) {
  return queueAndRunRecruitingBoardOperation({
    requisitionId: input.requisitionId,
    providerKey: input.providerKey,
    requestedOperation: "ingest_job_board_applicants",
    actorEmail: input.actorEmail ?? null
  });
}

export async function retryRecruitingBoardSyncRun(input: {
  syncRunId: string;
  actorEmail?: string | null;
}) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before retrying board sync runs."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("sync_runs")
    .select("id, retry_count, details")
    .eq("id", input.syncRunId)
    .maybeSingle();

  if (error || !data) {
    return {
      ok: false as const,
      message: error?.message ?? "Board sync run not found."
    };
  }

  const details = (data.details ?? {}) as Record<string, unknown>;
  const requestedOperation = String(details.requestedOperation ?? "");
  const providerKey = String(details.providerKey ?? "");
  const requisitionId = String(details.requisitionId ?? "");

  if (
    requestedOperation !== "publish_job"
    && requestedOperation !== "refresh_job_board_status"
    && requestedOperation !== "ingest_job_board_activity"
    && requestedOperation !== "ingest_job_board_applicants"
    && requestedOperation !== "expire_job_board_posting"
  ) {
    return {
      ok: false as const,
      message: "This sync run cannot be retried through the ATS boards workflow."
    };
  }

  return queueAndRunRecruitingBoardOperation({
    requisitionId,
    providerKey,
    requestedOperation,
    actorEmail: input.actorEmail ?? null,
    retryCount: Number(data.retry_count ?? 0) + 1
  });
}

export async function acknowledgeRecruitingBoardWarnings(input: {
  requisitionId: string;
  providerKey: string;
}) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before acknowledging board warnings."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("job_board_postings")
    .update({
      warning_flags: [],
      last_error: null
    })
    .eq("requisition_id", input.requisitionId)
    .eq("provider_key", input.providerKey);

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  return {
    ok: true as const,
    message: `Cleared board warnings for ${getBoardProviderLabel(input.providerKey)}.`
  };
}

async function getSubmissionCreationContext(input: {
  applicationId: string;
  templateName?: string;
  presetKey?: string;
}) {
  const [settings, dashboardData] = await Promise.all([
    getRecruitingSettings(),
    getRecruitingDashboardData()
  ]);
  const application = dashboardData.applications.find(
    (entry) => entry.id === input.applicationId
  );
  const candidate = dashboardData.candidates.find(
    (entry) => entry.id === application?.candidateId
  );
  const template =
    settings.submissionTemplates.find(
      (entry) => entry.name === input.templateName || entry.key === input.templateName
    ) ?? settings.submissionTemplates[0];
  const preset =
    settings.redactionPresets.find((entry) => entry.key === input.presetKey) ?? null;

  return {
    settings,
    dashboardData,
    application,
    candidate,
    template,
    preset
  };
}

async function updateApplicationSubmissionState(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  input: {
    applicationId: string;
    workflowStatus: RecruitingSubmission["workflowStatus"];
  }
) {
  const stage =
    input.workflowStatus === "sent"
      ? "Submitted"
      : input.workflowStatus === "approved"
        ? "Submitted"
        : "Review";

  await supabase
    .from("candidate_applications")
    .update({
      submission_ready: input.workflowStatus === "approved" || input.workflowStatus === "sent",
      stage
    })
    .eq("id", input.applicationId);
}

function getDeliveryRecipientsArray(value: string | null | undefined, submittedTo: string | null | undefined) {
  const parsed = parseCommaSeparatedValues(value);

  if (parsed.length > 0) {
    return parsed;
  }

  return submittedTo?.trim() ? [submittedTo.trim()] : [];
}

export async function createRecruitingSubmission(input: RecruitingSubmissionInput) {
  const parsed = submissionSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the submission values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving submissions."
    };
  }

  const redactedFields = parseCommaSeparatedValues(parsed.data.redactedFields);
  const { application, candidate, template, preset } = await getSubmissionCreationContext({
    applicationId: parsed.data.applicationId,
    templateName: parsed.data.templateName,
    presetKey: parsed.data.presetKey
  });
  const mergedRedactions = [
    ...new Set([
      ...redactedFields,
      ...(preset?.fields ?? []),
      ...(template?.defaultRedactions ?? [])
    ])
  ];
  const workflowStatus = asSubmissionWorkflowStatus(parsed.data.status);
  const packetPreview = buildSubmissionPacket({
    candidate: candidate ?? undefined,
    application: application ?? undefined,
    template,
    submittedTo: parsed.data.submittedTo || null,
    recruiterNotes: parsed.data.recruiterNotes || null,
    summaryOverride: parsed.data.summaryOverride || null,
    mergedRedactions
  });
  const submissionPayloadData = buildSubmissionPayload({
    candidate: candidate ?? undefined,
    application: application ?? undefined,
    packet: packetPreview
  });
  const deliveryRecipients = getDeliveryRecipientsArray(
    parsed.data.deliveryRecipients,
    parsed.data.submittedTo
  );

  const supabase = createSupabaseAdminClient();
  const submissionPayload = {
    application_id: parsed.data.applicationId,
    submitted_to: parsed.data.submittedTo || null,
    template_name: template?.name ?? parsed.data.templateName ?? null,
    status: normalizeSubmissionStatus(workflowStatus),
    workflow_status: workflowStatus,
    recruiter_owner_name: parsed.data.recruiterOwnerName || null,
    recruiter_owner_email: parsed.data.recruiterOwnerEmail || null,
    approval_requested_at: workflowStatus === "in_review" ? new Date().toISOString() : null,
    delivery_recipients: deliveryRecipients,
    packet_preview: packetPreview,
    submission_payload: submissionPayloadData,
    sent_at: workflowStatus === "sent" ? parsed.data.sentAt || new Date().toISOString() : null,
    redacted_fields: mergedRedactions
  };

  const { data: submissionRow, error } = await supabase
    .from("candidate_submissions")
    .insert(submissionPayload)
    .select("id")
    .single();

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  await updateApplicationSubmissionState(supabase, {
    applicationId: parsed.data.applicationId,
    workflowStatus
  });

  const contextResult = await getApplicationContext(supabase, parsed.data.applicationId);

  if (contextResult.error || !contextResult.data) {
    return {
      ok: false as const,
      message: contextResult.error?.message ?? "Submission saved but activity context could not be loaded."
    };
  }

  const activityError = await createRecruitingActivityEvent(supabase, {
    candidateId: contextResult.data.candidate_id,
    applicationId: parsed.data.applicationId,
    requisitionId: contextResult.data.requisition_id,
    eventType: "submission",
    headline:
      workflowStatus === "draft"
        ? "Submission draft created"
        : workflowStatus === "in_review"
          ? "Submission requested for approval"
          : workflowStatus === "sent"
            ? "Submission sent to client"
            : "Submission updated",
    detail:
      workflowStatus === "draft"
        ? "Draft submission package was saved for recruiter refinement."
        : workflowStatus === "in_review"
          ? "Submission package was sent to recruiting management for approval."
          : parsed.data.submittedTo?.trim()
            ? `Submission package was recorded for ${parsed.data.submittedTo.trim()}.`
            : "Submission package was updated.",
    stageLabel: workflowStatus === "sent" || workflowStatus === "approved" ? "Submitted" : "Review"
  });

  if (activityError) {
    return {
      ok: true as const,
      message: "Saved submission workflow state, but the activity timeline could not be updated yet."
    };
  }

  if (workflowStatus === "draft") {
    await createRecruitingNotification({
      severity: "warning",
      title: "ATS draft submission pending review",
      message: `A client submission remains in draft for application ${parsed.data.applicationId}.`,
      sourceKey: "recruiting-ats"
    });
  }
  if (workflowStatus === "in_review") {
    await createRecruitingNotification({
      severity: "warning",
      title: "ATS submission awaiting manager approval",
      message: `A submission for application ${parsed.data.applicationId} is waiting for manager approval.`,
      sourceKey: "recruiting-ats"
    });
  }

  return {
    ok: true as const,
    submissionId: submissionRow?.id as string | undefined,
    message:
      workflowStatus === "draft"
        ? "Saved submission draft."
        : workflowStatus === "in_review"
          ? "Saved submission and requested manager approval."
          : workflowStatus === "sent"
            ? "Saved submission as sent."
            : "Saved submission workflow."
  };
}

export async function updateRecruitingSubmission(input: RecruitingSubmissionUpdateInput) {
  const parsed = submissionSchema
    .extend({
      submissionId: z.string().uuid("Select a valid submission.")
    })
    .safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the submission values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before updating submissions."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { data: existingRow, error: existingError } = await supabase
    .from("candidate_submissions")
    .select("id, application_id, workflow_status")
    .eq("id", parsed.data.submissionId)
    .maybeSingle();

  if (existingError || !existingRow) {
    return {
      ok: false as const,
      message: existingError?.message ?? "Submission not found."
    };
  }

  const redactedFields = parseCommaSeparatedValues(parsed.data.redactedFields);
  const { application, candidate, template, preset } = await getSubmissionCreationContext({
    applicationId: existingRow.application_id,
    templateName: parsed.data.templateName,
    presetKey: parsed.data.presetKey
  });
  const mergedRedactions = [
    ...new Set([
      ...redactedFields,
      ...(preset?.fields ?? []),
      ...(template?.defaultRedactions ?? [])
    ])
  ];
  const workflowStatus = asSubmissionWorkflowStatus(parsed.data.status || existingRow.workflow_status);
  const packetPreview = buildSubmissionPacket({
    candidate: candidate ?? undefined,
    application: application ?? undefined,
    template,
    submittedTo: parsed.data.submittedTo || null,
    recruiterNotes: parsed.data.recruiterNotes || null,
    summaryOverride: parsed.data.summaryOverride || null,
    mergedRedactions
  });
  const submissionPayloadData = buildSubmissionPayload({
    candidate: candidate ?? undefined,
    application: application ?? undefined,
    packet: packetPreview
  });
  const deliveryRecipients = getDeliveryRecipientsArray(
    parsed.data.deliveryRecipients,
    parsed.data.submittedTo
  );

  const { error } = await supabase
    .from("candidate_submissions")
    .update({
      submitted_to: parsed.data.submittedTo || null,
      template_name: template?.name ?? parsed.data.templateName ?? null,
      status: normalizeSubmissionStatus(workflowStatus),
      workflow_status: workflowStatus,
      recruiter_owner_name: parsed.data.recruiterOwnerName || null,
      recruiter_owner_email: parsed.data.recruiterOwnerEmail || null,
      delivery_recipients: deliveryRecipients,
      packet_preview: packetPreview,
      submission_payload: submissionPayloadData,
      redacted_fields: mergedRedactions,
      sent_at: workflowStatus === "sent" ? parsed.data.sentAt || new Date().toISOString() : null
    })
    .eq("id", parsed.data.submissionId);

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  await updateApplicationSubmissionState(supabase, {
    applicationId: existingRow.application_id,
    workflowStatus
  });

  await createRecruitingNotification({
    severity: "info",
    title: "ATS submission updated",
    message: `Submission ${parsed.data.submissionId} was updated in the delivery workspace.`,
    sourceKey: "recruiting-ats"
  });

  return {
    ok: true as const,
    message: "Updated submission draft."
  };
}

export async function requestRecruitingSubmissionApproval(input: {
  submissionId: string;
}) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before requesting approval."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("candidate_submissions")
    .select("id, application_id")
    .eq("id", input.submissionId)
    .maybeSingle();

  if (error || !data) {
    return {
      ok: false as const,
      message: error?.message ?? "Submission not found."
    };
  }

  const now = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("candidate_submissions")
    .update({
      workflow_status: "in_review",
      status: "In Review",
      approval_requested_at: now,
      return_reason: null,
      returned_at: null
    })
    .eq("id", input.submissionId);

  if (updateError) {
    return {
      ok: false as const,
      message: updateError.message
    };
  }

  await updateApplicationSubmissionState(supabase, {
    applicationId: data.application_id,
    workflowStatus: "in_review"
  });

  const contextResult = await getApplicationContext(supabase, data.application_id);
  if (!contextResult.error && contextResult.data) {
    await createRecruitingActivityEvent(supabase, {
      candidateId: contextResult.data.candidate_id,
      applicationId: data.application_id,
      requisitionId: contextResult.data.requisition_id,
      eventType: "submission",
      headline: "Submission requested for approval",
      detail: "Recruiter requested manager approval for this client-ready submission.",
      stageLabel: "Review"
    });
  }

  await createRecruitingNotification({
    severity: "warning",
    title: "ATS submission awaiting manager approval",
    message: `Submission ${input.submissionId} was moved to manager approval.`,
    sourceKey: "recruiting-ats"
  });

  return {
    ok: true as const,
    message: "Submission moved to manager approval."
  };
}

export async function approveRecruitingSubmission(input: RecruitingSubmissionApprovalInput) {
  const parsed = submissionApprovalSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the approval values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before approving submissions."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("candidate_submissions")
    .select("id, application_id")
    .eq("id", parsed.data.submissionId)
    .maybeSingle();

  if (error || !data) {
    return {
      ok: false as const,
      message: error?.message ?? "Submission not found."
    };
  }

  const now = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("candidate_submissions")
    .update({
      workflow_status: "approved",
      status: "Approved",
      approver_name: parsed.data.approverName || null,
      approver_email: parsed.data.approverEmail || null,
      approved_at: now,
      approval_notes: parsed.data.approvalNotes || null,
      return_reason: null,
      returned_at: null,
      delivery_error: null
    })
    .eq("id", parsed.data.submissionId);

  if (updateError) {
    return {
      ok: false as const,
      message: updateError.message
    };
  }

  await updateApplicationSubmissionState(supabase, {
    applicationId: data.application_id,
    workflowStatus: "approved"
  });

  const contextResult = await getApplicationContext(supabase, data.application_id);
  if (!contextResult.error && contextResult.data) {
    await createRecruitingActivityEvent(supabase, {
      candidateId: contextResult.data.candidate_id,
      applicationId: data.application_id,
      requisitionId: contextResult.data.requisition_id,
      actorName: parsed.data.approverName || null,
      eventType: "submission",
      headline: "Submission approved",
      detail: parsed.data.approvalNotes?.trim()
        ? parsed.data.approvalNotes.trim()
        : "Recruiting manager approved the submission for delivery.",
      stageLabel: "Submitted"
    });
  }

  return {
    ok: true as const,
    message: "Submission approved and ready for delivery."
  };
}

export async function returnRecruitingSubmission(input: RecruitingSubmissionReturnInput) {
  const parsed = submissionReturnSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the return reason and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before returning submissions."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("candidate_submissions")
    .select("id, application_id")
    .eq("id", parsed.data.submissionId)
    .maybeSingle();

  if (error || !data) {
    return {
      ok: false as const,
      message: error?.message ?? "Submission not found."
    };
  }

  const { error: updateError } = await supabase
    .from("candidate_submissions")
    .update({
      workflow_status: "returned",
      status: "Returned",
      approver_name: parsed.data.approverName || null,
      approver_email: parsed.data.approverEmail || null,
      returned_at: new Date().toISOString(),
      return_reason: parsed.data.returnReason
    })
    .eq("id", parsed.data.submissionId);

  if (updateError) {
    return {
      ok: false as const,
      message: updateError.message
    };
  }

  await updateApplicationSubmissionState(supabase, {
    applicationId: data.application_id,
    workflowStatus: "returned"
  });

  await createRecruitingNotification({
    severity: "warning",
    title: "ATS submission returned for revision",
    message: parsed.data.returnReason,
    sourceKey: "recruiting-ats"
  });

  return {
    ok: true as const,
    message: "Submission returned to the recruiter for revision."
  };
}

export async function deliverRecruitingSubmission(input: RecruitingSubmissionDeliveryInput) {
  const parsed = submissionDeliverySchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Review the delivery values and try again."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before delivering submissions."
    };
  }

  const supabase = createSupabaseAdminClient();
  const dashboardData = await getRecruitingDashboardData();
  const submission = dashboardData.submissions.find((entry) => entry.id === parsed.data.submissionId);

  if (!submission) {
    return {
      ok: false as const,
      message: "Submission not found."
    };
  }

  if (submission.workflowStatus !== "approved") {
    return {
      ok: false as const,
      message: "Only approved submissions can be delivered."
    };
  }

  const deliveryRecipients = getDeliveryRecipientsArray(
    parsed.data.deliveryRecipients,
    submission.submittedTo
  );

  if (parsed.data.deliveryMode === "graph") {
    const graphResult = await getConnectorAdapter("microsoft-graph")?.execute("send_mail", {
      toRecipients: deliveryRecipients,
      subject: submission.packetPreview?.title ?? `${submission.candidateName} submission`,
      body: buildSubmissionEmailHtml(
        submission.packetPreview ?? {
          title: `${submission.candidateName} submission`,
          recipientLabel: submission.submittedTo ?? "Client",
          templateKey: null,
          tone: "concise",
          redactedFields: submission.redactedFields,
          summary: submission.candidateName,
          sections: []
        }
      )
    });

    if (!graphResult?.ok) {
      const retryRunId = await createRecruitingOperationSyncRun(supabase, {
        type: "submission_delivery_retry",
        actorEmail: parsed.data.actorEmail ?? null,
        retryCount: 1,
        details: {
          submissionId: parsed.data.submissionId,
          jobTitle: submission.jobTitle,
          requestedOperation: "retry_graph_delivery"
        }
      });
      await finalizeBoardSyncRun(supabase, {
        syncRunId: retryRunId,
        status: "failed",
        summary: graphResult?.summary ?? "Graph delivery failed.",
        failureReason: graphResult?.summary ?? "Graph delivery failed.",
        retryCount: 1,
        nextRetryAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        details: {
          sourceFeature: "recruiting-ats",
          operationType: "submission_delivery_retry",
          operationLabel: "Submission delivery retry",
          submissionId: parsed.data.submissionId,
          jobTitle: submission.jobTitle
        }
      });

      await supabase
        .from("candidate_submissions")
        .update({
          delivery_mode: "graph",
          delivery_recipients: deliveryRecipients,
          delivery_error: graphResult?.summary ?? "Graph delivery failed.",
          delivery_summary: `Graph delivery failed. Retry job ${retryRunId} was queued.`
        })
        .eq("id", parsed.data.submissionId);

      await createRecruitingNotification({
        severity: "critical",
        title: "ATS submission Graph delivery failed",
        message: graphResult?.summary ?? "Graph delivery failed.",
        sourceKey: "recruiting-ats"
      });

      return {
        ok: false as const,
        message: graphResult?.summary ?? "Graph delivery failed."
      };
    }
  }

  const sentAt = new Date().toISOString();
  const { error } = await supabase
    .from("candidate_submissions")
    .update({
      workflow_status: "sent",
      status: "Sent",
      sent_at: sentAt,
      delivery_mode: parsed.data.deliveryMode,
      delivery_recipients: deliveryRecipients,
      delivery_summary:
        parsed.data.deliveryMode === "graph"
          ? `Sent through Microsoft Graph to ${deliveryRecipients.join(", ")}.`
          : `Marked for manual/export delivery to ${deliveryRecipients.join(", ")}.`,
      delivery_error: null
    })
    .eq("id", parsed.data.submissionId);

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  await updateApplicationSubmissionState(supabase, {
    applicationId: submission.applicationId,
    workflowStatus: "sent"
  });

  const contextResult = await getApplicationContext(supabase, submission.applicationId);
  if (!contextResult.error && contextResult.data) {
    await createRecruitingActivityEvent(supabase, {
      candidateId: contextResult.data.candidate_id,
      applicationId: submission.applicationId,
      requisitionId: contextResult.data.requisition_id,
      actorName: parsed.data.actorName || null,
      eventType: "submission",
      headline:
        parsed.data.deliveryMode === "graph"
          ? "Submission sent through Microsoft Graph"
          : "Submission marked for manual delivery",
      detail:
        parsed.data.deliveryMode === "graph"
          ? `Submission was delivered to ${deliveryRecipients.join(", ")} through Microsoft Graph.`
          : `Submission was finalized for manual/export delivery to ${deliveryRecipients.join(", ")}.`,
      stageLabel: "Submitted"
    });
  }

  return {
    ok: true as const,
    message:
      parsed.data.deliveryMode === "graph"
        ? "Submission delivered through Microsoft Graph."
        : "Submission marked as sent for manual/export delivery."
  };
}

export async function retryRecruitingSubmissionDelivery(input: {
  submissionId: string;
  actorName?: string | null;
  actorEmail?: string | null;
}) {
  const detail = await getRecruitingSubmissionDetail(input.submissionId);

  if (!detail?.submission) {
    return {
      ok: false as const,
      message: "Submission not found."
    };
  }

  if (detail.submission.workflowStatus !== "approved") {
    return {
      ok: false as const,
      message: "Only approved submissions can be retried for Graph delivery."
    };
  }

  return deliverRecruitingSubmission({
    submissionId: input.submissionId,
    deliveryMode: "graph",
    deliveryRecipients: detail.submission.deliveryRecipients?.join(", ") ?? detail.submission.submittedTo ?? "",
    actorName: input.actorName ?? undefined,
    actorEmail: input.actorEmail ?? undefined
  });
}

async function createRecruitingImportBatch(input: {
  entity: "jobs" | "candidates";
  rowCount: number;
  headers: string[];
  actorEmail?: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const syncRunId = await createRecruitingOperationSyncRun(supabase, {
    type: input.entity === "jobs" ? "jobs_csv_import" : "candidates_csv_import",
    actorEmail: input.actorEmail ?? null,
    details: {
      entity: input.entity,
      rowCount: input.rowCount,
      headers: input.headers
    }
  });
  const { data, error } = await supabase
    .from("recruiting_import_batches")
    .insert({
      entity: input.entity,
      status: "queued",
      row_count: input.rowCount,
      imported_count: 0,
      failed_count: 0,
      errors: [],
      actor_email: input.actorEmail ?? null,
      sync_run_id: syncRunId,
      payload_json: {
        headers: input.headers
      }
    })
    .select("id")
    .single();

  if (error || !data) {
    throw error ?? new Error("Import batch could not be created.");
  }

  return {
    batchId: String(data.id),
    syncRunId
  };
}

async function runRecruitingImportBatch(input: {
  entity: "jobs" | "candidates";
  csvText: string;
  actorEmail?: string | null;
}): Promise<RecruitingImportResult> {
  const { headers, rows } = parseCsvText(input.csvText);

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false,
      entity: input.entity,
      importedCount: 0,
      failedCount: 0,
      errors: ["Supabase service role credentials are required before ATS imports can run."],
      message: "Supabase service role credentials are required before ATS imports can run."
    };
  }

  const supabase = createSupabaseAdminClient();
  const { batchId, syncRunId } = await createRecruitingImportBatch({
    entity: input.entity,
    rowCount: rows.length,
    headers,
    actorEmail: input.actorEmail ?? null
  });

  await supabase
    .from("recruiting_import_batches")
    .update({
      status: "running"
    })
    .eq("id", batchId);

  await finalizeBoardSyncRun(supabase, {
    syncRunId,
    status: "running",
    summary: `${input.entity === "jobs" ? "Jobs" : "Candidates"} import started.`,
    details: {
      entity: input.entity,
      importBatchId: batchId,
      rowCount: rows.length
    }
  });

  const errors: string[] = [];
  let importedCount = 0;

  for (const [index, row] of rows.entries()) {
    const result =
      input.entity === "jobs"
        ? await createRecruitingJob({
          internalJobId: row.internalJobId || row.internal_job_id || "",
          title: row.title || "",
          clientName: row.clientName || row.client_name || "",
          department: row.department || "",
          location: row.location || "",
          priority: row.priority || "",
          status: row.status || "",
          description: row.description || ""
        })
        : await createRecruitingCandidate({
          fullName: row.fullName || row.full_name || "",
          email: row.email || "",
          phone: row.phone || "",
          source: row.source || "",
          location: row.location || "",
          skillsSummary: row.skillsSummary || row.skills_summary || "",
          resumeUrl: row.resumeUrl || row.resume_url || "",
          resumeFileName: row.resumeFileName || row.resume_file_name || "",
          candidateStatus: row.candidateStatus || row.candidate_status || "",
          ownerName: row.ownerName || row.owner_name || ""
        });

    if (result.ok) {
      importedCount += 1;
    } else {
      errors.push(`Row ${index + 2}: ${result.message}`);
    }
  }

  const status = errors.length > 0 ? "failed" : "completed";
  await supabase
    .from("recruiting_import_batches")
    .update({
      status,
      imported_count: importedCount,
      failed_count: errors.length,
      errors,
      completed_at: new Date().toISOString()
    })
    .eq("id", batchId);

  await finalizeBoardSyncRun(supabase, {
    syncRunId,
    status,
    summary:
      errors.length === 0
        ? `${input.entity === "jobs" ? "Jobs" : "Candidates"} import completed successfully.`
        : `${input.entity === "jobs" ? "Jobs" : "Candidates"} import completed with ${errors.length} row error(s).`,
    failureReason: errors.length > 0 ? errors[0] ?? "Import failed." : null,
    details: {
      entity: input.entity,
      importBatchId: batchId,
      importedCount,
      failedCount: errors.length
    }
  });

  if (errors.length > 0) {
    await createRecruitingNotification({
      severity: "warning",
      title: `ATS ${input.entity} import completed with errors`,
      message: `${errors.length} ${input.entity} row(s) failed validation or save.`,
      sourceKey: "recruiting-ats"
    });
  }

  return {
    ok: errors.length === 0,
    entity: input.entity,
    importedCount,
    failedCount: errors.length,
    errors,
    message:
      errors.length === 0
        ? `Queued and completed ${input.entity} import (${importedCount} rows).`
        : `Queued ${input.entity} import and completed with ${errors.length} row error(s).`
  };
}

export async function importRecruitingJobsCsv(
  csvText: string,
  actorEmail?: string | null
): Promise<RecruitingImportResult> {
  return runRecruitingImportBatch({
    entity: "jobs",
    csvText,
    actorEmail: actorEmail ?? null
  });
}

export async function importRecruitingCandidatesCsv(
  csvText: string,
  actorEmail?: string | null
): Promise<RecruitingImportResult> {
  return runRecruitingImportBatch({
    entity: "candidates",
    csvText,
    actorEmail: actorEmail ?? null
  });
}

export async function exportRecruitingCsv(kind: RecruitingExportKind) {
  const dashboardData = await getRecruitingDashboardData();
  const rows =
    kind === "jobs"
      ? [
          ["internalJobId", "title", "clientName", "department", "location", "priority", "status", "description"],
          ...dashboardData.jobs.map((job) => [
            job.internalJobId ?? "",
            job.title,
            job.clientName ?? "",
            job.department ?? "",
            job.location ?? "",
            job.priority,
            job.status,
            job.description ?? ""
          ])
        ]
      : kind === "candidates"
        ? [
            [
              "fullName",
              "email",
              "phone",
              "source",
              "location",
              "skillsSummary",
              "resumeUrl",
              "resumeFileName",
              "candidateStatus",
              "ownerName"
            ],
            ...dashboardData.candidates.map((candidate) => [
              candidate.fullName,
              candidate.email ?? "",
              candidate.phone ?? "",
              candidate.source ?? "",
              candidate.location ?? "",
              candidate.skillsSummary ?? "",
              candidate.resumeUrl ?? "",
              candidate.resumeFileName ?? "",
              candidate.candidateStatus ?? "",
              candidate.ownerName ?? ""
            ])
          ]
        : kind === "applications"
          ? [
              ["candidateName", "jobTitle", "clientName", "stage", "submissionReady", "interviewerOwner"],
              ...dashboardData.applications.map((application) => [
                application.candidateName,
                application.jobTitle,
                application.clientName ?? "",
                application.stage,
                application.submissionReady ? "Yes" : "No",
                application.interviewerOwner ?? ""
              ])
            ]
          : [
              [
                "candidateName",
                "jobTitle",
                "submittedTo",
                "templateName",
                "workflowStatus",
                "deliveryMode",
                "deliveryRecipients",
                "status",
                "redactedFields"
              ],
              ...dashboardData.submissions.map((submission) => [
                submission.candidateName,
                submission.jobTitle,
                submission.submittedTo ?? "",
                submission.templateName ?? "",
                submission.workflowStatus,
                submission.deliveryMode ?? "",
                (submission.deliveryRecipients ?? []).join("|"),
                submission.status ?? "",
                submission.redactedFields.join("|")
              ])
            ];

  return rows.map((row) => row.map((value) => csvEscape(value)).join(",")).join("\n");
}
