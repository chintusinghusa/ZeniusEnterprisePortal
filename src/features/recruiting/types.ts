export type RecruitingJob = {
  id: string;
  internalJobId: string | null;
  title: string;
  clientName: string | null;
  department?: string | null;
  location: string | null;
  priority: string;
  status: string;
  description: string | null;
  createdAt: string | null;
  archivedAt?: string | null;
};

export type RecruitingCandidate = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  source: string | null;
  location: string | null;
  skillsSummary: string | null;
  resumeUrl?: string | null;
  resumeFileName?: string | null;
  candidateStatus?: string | null;
  ownerName?: string | null;
  profileFreshnessDays: number | null;
  createdAt: string | null;
};

export type RecruitingApplication = {
  id: string;
  requisitionId: string;
  candidateId: string;
  candidateName: string;
  jobTitle: string;
  clientName: string | null;
  stage: string;
  submissionReady: boolean;
  interviewerOwner?: string | null;
  lastStageChangeAt?: string | null;
  createdAt: string | null;
};

export type RecruitingJobNote = {
  id: string;
  requisitionId: string;
  jobTitle: string;
  authorName: string;
  note: string;
  createdAt: string | null;
};

export type RecruitingJobBoardPosting = {
  id: string;
  requisitionId: string;
  jobTitle: string;
  providerKey: string;
  boardName: string;
  postingStatus: string;
  expiresAt: string | null;
  publishedAt: string | null;
  publishUrl: string | null;
  createdAt: string | null;
};

export type RecruitingSubmission = {
  id: string;
  applicationId: string;
  candidateId?: string;
  candidateName: string;
  jobTitle: string;
  submittedTo: string | null;
  templateName: string | null;
  status?: string | null;
  submissionPayload?: Record<string, unknown> | null;
  sentAt: string | null;
  redactedFields: string[];
  createdAt: string | null;
};

export type RecruitingJobInput = {
  internalJobId?: string;
  title: string;
  clientName?: string;
  department?: string;
  location?: string;
  priority?: string;
  status?: string;
  description?: string;
};

export type RecruitingJobUpdateInput = RecruitingJobInput & {
  jobId: string;
};

export type RecruitingJobArchiveInput = {
  jobId: string;
};

export type RecruitingCandidateInput = {
  fullName: string;
  email?: string;
  phone?: string;
  source?: string;
  location?: string;
  skillsSummary?: string;
  resumeUrl?: string;
  resumeFileName?: string;
  candidateStatus?: string;
  ownerName?: string;
};

export type RecruitingCandidateUpdateInput = RecruitingCandidateInput & {
  candidateId: string;
  profileFreshnessDays?: string;
};

export type RecruitingApplicationInput = {
  requisitionId: string;
  candidateId: string;
  stage?: string;
};

export type RecruitingJobNoteInput = {
  requisitionId: string;
  authorName?: string;
  note: string;
};

export type RecruitingCandidateNote = {
  id: string;
  candidateId: string;
  candidateName: string;
  authorName: string;
  note: string;
  createdAt: string | null;
};

export type RecruitingCandidateNoteInput = {
  candidateId: string;
  authorName?: string;
  note: string;
};

export type RecruitingJobBoardPostingInput = {
  requisitionId: string;
  boardName: string;
  providerKey?: string;
  postingStatus?: string;
  expiresAt?: string;
};

export type RecruitingBulkPublishInput = {
  requisitionId: string;
  providerKeys: string[];
};

export type RecruitingBoardProvider = {
  key: string;
  name: string;
  category: "core" | "extended";
  defaultExpiryDays: number;
};

export type RecruitingSubmissionInput = {
  applicationId: string;
  submittedTo?: string;
  templateName?: string;
  presetKey?: string;
  status?: string;
  sentAt?: string;
  redactedFields?: string;
};

export type RecruitingApplicationStageChangeInput = {
  applicationId: string;
  stage: string;
  note?: string;
  actorName?: string;
};

export type RecruitingSearchFilters = {
  q?: string;
  skillsQuery?: string;
  stage?: string;
  location?: string;
  source?: string;
  recency?: string;
};

export type RecruitingCandidateDetail = {
  candidate: RecruitingCandidate;
  applications: RecruitingApplication[];
  candidateNotes: RecruitingCandidateNote[];
  feedback: RecruitingInterviewFeedback[];
  activity: RecruitingActivityEvent[];
  submissions: RecruitingSubmission[];
  matches: RecruitingJobMatch[];
  source: "supabase" | "demo";
};

export type RecruitingJobDetail = {
  job: RecruitingJob;
  applications: RecruitingApplication[];
  notes: RecruitingJobNote[];
  postings: RecruitingJobBoardPosting[];
  matches: RecruitingCandidateMatch[];
  source: "supabase" | "demo";
};

export type RecruitingJobMatch = {
  jobId: string;
  jobTitle: string;
  clientName: string | null;
  score: number;
  reasons: string[];
};

export type RecruitingCandidateMatch = {
  candidateId: string;
  candidateName: string;
  location: string | null;
  source: string | null;
  score: number;
  reasons: string[];
};

export type RecruitingJobShortlist = {
  jobId: string;
  jobTitle: string;
  clientName: string | null;
  priority: string;
  matches: RecruitingCandidateMatch[];
};

export type RecruitingBoardInsight = {
  providerKey: string;
  boardName: string;
  liveCount: number;
  expiringSoonCount: number;
  draftCount: number;
  publishedTodayCount: number;
};

export type RecruitingInterviewerQueueItem = {
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  clientName: string | null;
  stage: string;
  submissionReady: boolean;
  urgency: "high" | "medium";
};

export type RecruitingBoardActivity = {
  id: string;
  providerKey: string;
  boardName: string;
  jobTitle: string;
  activityType: "application" | "view_spike" | "expiry_alert" | "sync";
  headline: string;
  detail: string;
  activityAt: string;
  candidateName?: string;
  applicationStage?: string;
};

export type RecruitingActivityEvent = {
  id: string;
  candidateId: string;
  applicationId: string | null;
  requisitionId: string | null;
  candidateName: string;
  jobTitle: string | null;
  actorName: string;
  eventType:
    | "application_created"
    | "candidate_note"
    | "job_note"
    | "stage_changed"
    | "submission";
  headline: string;
  detail: string;
  stageLabel: string | null;
  createdAt: string;
};

export type RecruitingInterviewFeedback = {
  id: string;
  applicationId: string;
  candidateId: string;
  candidateName: string;
  jobTitle: string;
  interviewerName: string;
  recommendation: string;
  notes: string;
  createdAt: string | null;
};

export type RecruitingInterviewFeedbackInput = {
  applicationId: string;
  interviewerName: string;
  recommendation: string;
  notes: string;
};

export type RecruitingStageDefinition = {
  key: string;
  label: string;
  colorToken: string;
  interviewerVisible: boolean;
};

export type RecruitingSubmissionTemplate = {
  key: string;
  name: string;
  tone: string;
  sections: string[];
  defaultRedactions: string[];
};

export type RecruitingRedactionPreset = {
  key: string;
  name: string;
  description: string;
  fields: string[];
};

export type RecruitingSettings = {
  stageDefinitions: RecruitingStageDefinition[];
  submissionTemplates: RecruitingSubmissionTemplate[];
  redactionPresets: RecruitingRedactionPreset[];
  defaultBoardProviders: string[];
  savedSearchPresets: string[];
  settingsKeys: string[];
};

export type RecruitingStageSummary = {
  stage: string;
  count: number;
  applications: RecruitingApplication[];
  interviewerVisible: boolean;
  colorToken: string;
};

export type RecruitingImportResult = {
  ok: boolean;
  entity: "jobs" | "candidates";
  importedCount: number;
  failedCount: number;
  errors: string[];
  message: string;
};

export type RecruitingExportKind =
  | "jobs"
  | "candidates"
  | "applications"
  | "submissions";

export type RecruitingHealthSummary = {
  boardConnectorStatus: "healthy" | "degraded" | "planned";
  boardConnectorSummary: string;
  settingsConfigured: boolean;
  importExportReady: boolean;
  stalePostingCount: number;
  draftSubmissionCount: number;
};
