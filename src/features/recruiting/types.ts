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
  sourceProviderKey?: string | null;
  sourceMetadata?: Record<string, unknown> | null;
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
  sourceProviderKey?: string | null;
  ingestionMetadata?: Record<string, unknown> | null;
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
  externalPostingId?: string | null;
  providerStatus?: string | null;
  rawProviderStatus?: string | null;
  lastSyncedAt?: string | null;
  lastIngestedAt?: string | null;
  syncCursor?: string | null;
  warningFlags: string[];
  latestSyncRunId?: string | null;
  lastError?: string | null;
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
  workflowStatus: "draft" | "in_review" | "approved" | "sent" | "returned";
  recruiterOwnerName?: string | null;
  recruiterOwnerEmail?: string | null;
  approverName?: string | null;
  approverEmail?: string | null;
  approvalRequestedAt?: string | null;
  approvedAt?: string | null;
  returnedAt?: string | null;
  approvalNotes?: string | null;
  returnReason?: string | null;
  deliveryMode?: "manual" | "graph" | null;
  deliveryRecipients?: string[] | null;
  deliverySummary?: string | null;
  deliveryError?: string | null;
  packetPreview?: RecruitingSubmissionPacket | null;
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
  summaryOverride?: string;
  recruiterNotes?: string;
  deliveryRecipients?: string;
  recruiterOwnerName?: string;
  recruiterOwnerEmail?: string;
};

export type RecruitingSubmissionUpdateInput = RecruitingSubmissionInput & {
  submissionId: string;
};

export type RecruitingSubmissionApprovalInput = {
  submissionId: string;
  approverName?: string;
  approverEmail?: string;
  approvalNotes?: string;
};

export type RecruitingSubmissionReturnInput = {
  submissionId: string;
  approverName?: string;
  approverEmail?: string;
  returnReason: string;
};

export type RecruitingSubmissionDeliveryInput = {
  submissionId: string;
  deliveryMode: "manual" | "graph";
  deliveryRecipients?: string;
  actorName?: string;
  actorEmail?: string;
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
  requisitionId?: string | null;
  syncRunId?: string | null;
  providerKey: string;
  boardName: string;
  jobTitle: string;
  activityType:
    | "application"
    | "view_spike"
    | "expiry_alert"
    | "sync"
    | "publish"
    | "status_refresh"
    | "applicant_ingestion";
  headline: string;
  detail: string;
  activityAt: string;
  candidateName?: string;
  applicationStage?: string;
  externalActivityId?: string | null;
  dedupeKey?: string | null;
};

export type RecruitingBoardSyncIssue = {
  syncRunId: string;
  providerKey: string;
  boardName: string;
  operation: string;
  status: string;
  requisitionId?: string | null;
  jobTitle?: string | null;
  failureReason?: string | null;
  retryCount: number;
  nextRetryAt?: string | null;
  startedAt?: string | null;
  actorEmail?: string | null;
};

export type RecruitingBoardProviderHealth = {
  providerKey: string;
  boardName: string;
  category: "core" | "extended";
  ready: boolean;
  status: "healthy" | "degraded" | "planned";
  summary: string;
  livePostings: number;
  queuedRuns: number;
  failedRuns: number;
  unresolvedWarnings: number;
};

export type RecruitingBoardAutomationData = {
  providerHealth: RecruitingBoardProviderHealth[];
  syncIssues: RecruitingBoardSyncIssue[];
  recentSyncIssues: RecruitingBoardSyncIssue[];
  operationSummary: {
    queuedCount: number;
    runningCount: number;
    failedCount: number;
    staleCount: number;
  };
  unresolvedNotifications: Array<{
    id: string;
    severity: "info" | "warning" | "critical";
    title: string;
    message: string;
    sourceKey: string;
    createdAt: string | null;
  }>;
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

export type RecruitingSubmissionPacketSection = {
  heading: string;
  content: string;
};

export type RecruitingSubmissionPacket = {
  title: string;
  recipientLabel: string;
  templateKey: string | null;
  tone: string;
  redactedFields: string[];
  summary: string;
  sections: RecruitingSubmissionPacketSection[];
  recruiterNotes?: string | null;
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

export type RecruitingOperationJobType =
  | "jobs_csv_import"
  | "candidates_csv_import"
  | "board_publish"
  | "board_status_refresh"
  | "board_applicant_ingestion"
  | "board_expiry_check"
  | "submission_delivery_retry";

export type RecruitingOperationStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "retrying"
  | "acknowledged";

export type RecruitingOperationJob = {
  id: string;
  type: RecruitingOperationJobType;
  status: RecruitingOperationStatus;
  label: string;
  providerKey?: string | null;
  requisitionId?: string | null;
  submissionId?: string | null;
  importBatchId?: string | null;
  jobTitle?: string | null;
  triggerSource?: string | null;
  retryCount: number;
  failureReason?: string | null;
  nextRetryAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  actorEmail?: string | null;
};

export type RecruitingImportBatch = {
  id: string;
  entity: "jobs" | "candidates";
  status: RecruitingOperationStatus;
  rowCount: number;
  importedCount: number;
  failedCount: number;
  errors: string[];
  createdAt: string | null;
  completedAt: string | null;
  actorEmail?: string | null;
  syncRunId?: string | null;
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
  unresolvedBoardIssueCount: number;
  draftSubmissionCount: number;
  approvalsPendingCount: number;
  sendFailuresCount: number;
  queuedOperationCount: number;
  failedOperationCount: number;
  unresolvedImportIssueCount: number;
  providerBacklogCount: number;
  graphDeliveryReady: boolean;
  draftPersistenceAvailable: boolean;
  sessionConfigured: boolean;
  recoveryEnabled: boolean;
};

export type RecruitingSubmissionDetail = {
  submission: RecruitingSubmission;
  application: RecruitingApplication | null;
  candidate: RecruitingCandidate | null;
  relatedActivity: RecruitingActivityEvent[];
  source: "supabase" | "demo";
};

export type RecruitingDraftStatus = "idle" | "saving" | "saved" | "recovered" | "dirty";

export type RecruitingDraftValue = string | string[];

export type RecruitingDraftRecord = {
  key: string;
  values: Record<string, RecruitingDraftValue>;
  updatedAt: string;
};
