import { z } from "zod";

import {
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
  RecruitingActivityEvent,
  RecruitingBoardActivity,
  RecruitingBoardInsight,
  RecruitingBoardProvider,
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
  RecruitingStageSummary,
  RecruitingSubmission,
  RecruitingSubmissionInput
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
  redactedFields: z.string().trim().optional()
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
  expires_at: string | null;
  published_at: string | null;
  publish_url: string | null;
  created_at: string | null;
  job_requisitions: {
    title: string;
  }[] | null;
};

type DbSubmissionRow = {
  id: string;
  application_id: string;
  submitted_to: string | null;
  template_name: string | null;
  status: string | null;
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
    expiresAt: row.expires_at,
    publishedAt: row.published_at,
    publishUrl: row.publish_url,
    createdAt: row.created_at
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
    expiresAt: posting.expiresAt,
    publishedAt: posting.publishedAt,
    publishUrl: posting.publishUrl,
    createdAt: null
  }));

  const submissions: RecruitingSubmission[] = demoSubmissions.map((submission) => ({
    id: demoId(`${submission.candidateName}-${submission.jobTitle}-${submission.sentAt}`),
    applicationId: demoId(`${submission.candidateName}-${submission.jobTitle}`),
    candidateId: demoId(submission.candidateName),
    candidateName: submission.candidateName,
    jobTitle: submission.jobTitle,
    submittedTo: submission.submittedTo,
    templateName: submission.templateName,
    status: submission.status ?? "Sent",
    submissionPayload: submission.submissionPayload ?? null,
    sentAt: submission.sentAt,
    redactedFields: submission.redactedFields,
    createdAt: null
  }));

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
    const [jobsResult, candidatesResult, applicationsResult, notesResult, postingsResult, submissionsResult] = await Promise.all([
      supabase
        .from("job_requisitions")
        .select("id, internal_job_id, title, client_name, department, location, priority, status, description, created_at, archived_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("candidates")
        .select("id, full_name, email, phone, source, location, skills_summary, resume_url, resume_file_name, candidate_status, owner_name, profile_freshness_days, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("candidate_applications")
        .select(
          "id, requisition_id, candidate_id, stage, submission_ready, interviewer_owner, last_stage_change_at, created_at, job_requisitions(title, client_name), candidates(full_name)"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("job_notes")
        .select("id, requisition_id, note, author_name, created_at, employee_profiles(full_name), job_requisitions(title)")
        .order("created_at", { ascending: false }),
      supabase
        .from("job_board_postings")
        .select(
          "id, requisition_id, provider_key, board_name, posting_status, expires_at, published_at, publish_url, created_at, job_requisitions(title)"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("candidate_submissions")
        .select(
          "id, application_id, submitted_to, template_name, status, submission_payload, sent_at, redacted_fields, created_at, candidate_applications(candidate_id, candidates(full_name), job_requisitions(title))"
        )
        .order("created_at", { ascending: false })
    ]);

    if (
      jobsResult.error ||
      candidatesResult.error ||
      applicationsResult.error ||
      notesResult.error ||
      postingsResult.error ||
      submissionsResult.error
    ) {
      throw (
        jobsResult.error ??
        candidatesResult.error ??
        applicationsResult.error ??
        notesResult.error ??
        postingsResult.error ??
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
      boardActivities: [],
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
        (posting) => posting.postingStatus.toLowerCase() === "live" || posting.postingStatus.toLowerCase() === "published"
      ).length,
      expiringSoonCount: providerPostings.filter(
        (posting) => posting.postingStatus.toLowerCase() === "expiring soon"
      ).length,
      draftCount: providerPostings.filter(
        (posting) => posting.postingStatus.toLowerCase() === "draft"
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
  const [dashboardData, settings] = await Promise.all([
    getRecruitingDashboardData(),
    getRecruitingSettings()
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
    (submission) => (submission.status ?? "Sent").toLowerCase() === "draft"
  ).length;

  return {
    boardConnectorStatus: boardHealth.status,
    boardConnectorSummary: boardHealth.summary,
    settingsConfigured:
      settings.stageDefinitions.length > 0 &&
      settings.submissionTemplates.length > 0 &&
      settings.redactionPresets.length > 0,
    importExportReady: hasSupabaseConfig() && hasSupabaseServiceRole(),
    stalePostingCount,
    draftSubmissionCount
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

export async function publishRecruitingJobToBoards(input: RecruitingBulkPublishInput) {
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

  const publishedAt = new Date();
  const supabase = createSupabaseAdminClient();
  const rows = providers.map((provider) => ({
    requisition_id: parsed.data.requisitionId,
    provider_key: provider.key,
    board_name: provider.name,
    posting_status: "Published",
    published_at: publishedAt.toISOString(),
    expires_at: new Date(
      publishedAt.getTime() + provider.defaultExpiryDays * 24 * 60 * 60 * 1000
    ).toISOString(),
    publish_url: buildPublishUrl(provider.key, parsed.data.requisitionId),
    external_posting_id: `${provider.key}-${parsed.data.requisitionId}`
  }));

  const { error } = await supabase.from("job_board_postings").upsert(rows, {
    onConflict: "requisition_id,provider_key"
  });

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  return {
    ok: true as const,
    message: `Published job to ${providers.map((provider) => provider.name).join(", ")}.`
  };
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

  const redactedFields = parsed.data.redactedFields
    ? parsed.data.redactedFields
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean)
    : [];

  const [settings, dashboardData] = await Promise.all([
    getRecruitingSettings(),
    getRecruitingDashboardData()
  ]);
  const contextCandidateApplication = dashboardData.applications.find(
    (application) => application.id === parsed.data.applicationId
  );
  const candidate = dashboardData.candidates.find(
    (entry) => entry.id === contextCandidateApplication?.candidateId
  );
  const template =
    settings.submissionTemplates.find(
      (entry) => entry.name === parsed.data.templateName || entry.key === parsed.data.templateName
    ) ?? settings.submissionTemplates[0];
  const preset =
    settings.redactionPresets.find((entry) => entry.key === parsed.data.presetKey) ?? null;
  const mergedRedactions = [...new Set([...redactedFields, ...(preset?.fields ?? []), ...(template?.defaultRedactions ?? [])])];
  const submissionPayloadData: Record<string, unknown> = {
    templateKey: template?.key ?? null,
    tone: template?.tone ?? "concise",
    candidateSummary: candidate
      ? {
          fullName: candidate.fullName,
          source: candidate.source,
          location: candidate.location,
          skillsSummary: candidate.skillsSummary,
          ownerName: candidate.ownerName
        }
      : null,
    sections: (template?.sections ?? []).map((section) => ({
      heading: section,
      content:
        section === "Profile Summary"
          ? candidate?.skillsSummary ?? "Summary not available yet."
          : section === "Role Alignment"
            ? contextCandidateApplication
              ? `${contextCandidateApplication.candidateName} is currently aligned to ${contextCandidateApplication.jobTitle}.`
              : "Role alignment is pending."
            : section === "Availability"
              ? "Availability to be confirmed with recruiter."
              : "Content to be completed by recruiter."
    }))
  };

  const supabase = createSupabaseAdminClient();
  const submissionPayload = {
    application_id: parsed.data.applicationId,
    submitted_to: parsed.data.submittedTo || null,
    template_name: template?.name ?? parsed.data.templateName ?? null,
    status: parsed.data.status || "Sent",
    submission_payload: submissionPayloadData,
    sent_at: parsed.data.sentAt || null,
    redacted_fields: mergedRedactions
  };

  const { error } = await supabase.from("candidate_submissions").insert(submissionPayload);

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  const normalizedSubmissionStatus = (parsed.data.status || "Sent").toLowerCase();
  const shouldMarkSubmitted = normalizedSubmissionStatus !== "draft";
  const { error: updateError } = await supabase
    .from("candidate_applications")
    .update({
      submission_ready: shouldMarkSubmitted,
      stage: shouldMarkSubmitted ? "Submitted" : "Review"
    })
    .eq("id", parsed.data.applicationId);

  if (updateError) {
    return {
      ok: false as const,
      message: updateError.message
    };
  }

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
    headline: "Submission sent to client",
    detail:
      parsed.data.submittedTo?.trim()
        ? `Submission package was ${shouldMarkSubmitted ? "sent to" : "prepared for"} ${parsed.data.submittedTo.trim()}.`
        : shouldMarkSubmitted
          ? "Submission package was recorded and the application was marked as submitted."
          : "Draft submission package was recorded for recruiter review.",
    stageLabel: shouldMarkSubmitted ? "Submitted" : "Review"
  });

  if (activityError) {
    return {
      ok: true as const,
      message: shouldMarkSubmitted
        ? "Saved client-ready submission and marked the application as submitted, but the activity timeline could not be updated yet."
        : "Saved draft submission and updated the application review state, but the activity timeline could not be updated yet."
    };
  }

  if ((parsed.data.status || "Sent").toLowerCase() === "draft") {
    await createRecruitingNotification({
      severity: "warning",
      title: "ATS draft submission pending review",
      message: `A client submission remains in draft for application ${parsed.data.applicationId}.`,
      sourceKey: "recruiting-ats"
    });
  }

  return {
    ok: true as const,
    message: shouldMarkSubmitted
      ? "Saved client-ready submission and marked the application as submitted."
      : "Saved draft submission and kept the application in review."
  };
}

export async function importRecruitingJobsCsv(csvText: string): Promise<RecruitingImportResult> {
  const { rows } = parseCsvText(csvText);
  const errors: string[] = [];
  let importedCount = 0;

  for (const [index, row] of rows.entries()) {
    const result = await createRecruitingJob({
      internalJobId: row.internalJobId || row.internal_job_id || "",
      title: row.title || "",
      clientName: row.clientName || row.client_name || "",
      department: row.department || "",
      location: row.location || "",
      priority: row.priority || "",
      status: row.status || "",
      description: row.description || ""
    });

    if (result.ok) {
      importedCount += 1;
    } else {
      errors.push(`Row ${index + 2}: ${result.message}`);
    }
  }

  if (errors.length > 0) {
    await createRecruitingNotification({
      severity: "warning",
      title: "ATS job import completed with errors",
      message: `${errors.length} job rows failed validation or save.`,
      sourceKey: "recruiting-ats"
    });
  }

  return {
    ok: errors.length === 0,
    entity: "jobs",
    importedCount,
    failedCount: errors.length,
    errors,
    message:
      errors.length === 0
        ? `Imported ${importedCount} jobs.`
        : `Imported ${importedCount} jobs with ${errors.length} row errors.`
  };
}

export async function importRecruitingCandidatesCsv(
  csvText: string
): Promise<RecruitingImportResult> {
  const { rows } = parseCsvText(csvText);
  const errors: string[] = [];
  let importedCount = 0;

  for (const [index, row] of rows.entries()) {
    const result = await createRecruitingCandidate({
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

  if (errors.length > 0) {
    await createRecruitingNotification({
      severity: "warning",
      title: "ATS candidate import completed with errors",
      message: `${errors.length} candidate rows failed validation or save.`,
      sourceKey: "recruiting-ats"
    });
  }

  return {
    ok: errors.length === 0,
    entity: "candidates",
    importedCount,
    failedCount: errors.length,
    errors,
    message:
      errors.length === 0
        ? `Imported ${importedCount} candidates.`
        : `Imported ${importedCount} candidates with ${errors.length} row errors.`
  };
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
              ["candidateName", "jobTitle", "submittedTo", "templateName", "status", "redactedFields"],
              ...dashboardData.submissions.map((submission) => [
                submission.candidateName,
                submission.jobTitle,
                submission.submittedTo ?? "",
                submission.templateName ?? "",
                submission.status ?? "",
                submission.redactedFields.join("|")
              ])
            ];

  return rows.map((row) => row.map((value) => csvEscape(value)).join(",")).join("\n");
}
