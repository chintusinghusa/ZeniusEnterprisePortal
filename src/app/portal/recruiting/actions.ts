"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  archiveRecruitingJob,
  acknowledgeRecruitingBoardWarnings,
  approveRecruitingSubmission,
  createRecruitingApplication,
  createRecruitingCandidateNote,
  createRecruitingCandidate,
  createRecruitingInterviewFeedback,
  createRecruitingJob,
  createRecruitingJobBoardPosting,
  createRecruitingJobNote,
  createRecruitingSubmission,
  deliverRecruitingSubmission,
  ingestRecruitingJobBoardApplicants,
  importRecruitingCandidatesCsv,
  importRecruitingJobsCsv,
  publishRecruitingJobToBoards,
  refreshRecruitingJobBoardStatus,
  retryRecruitingSubmissionDelivery,
  requestRecruitingSubmissionApproval,
  returnRecruitingSubmission,
  retryRecruitingBoardSyncRun,
  updateRecruitingSubmission,
  updateRecruitingApplicationStage,
  updateRecruitingCandidate,
  updateRecruitingJob
} from "@/features/recruiting/data";
import { savePlatformSetting } from "@/features/platform/data";
import {
  canManageRecruitingAdmin,
  canManageRecruitingImports
} from "@/features/recruiting/permissions";
import { getPortalUserContext } from "@/features/rbac/server";

function redirectWithResult(
  result: { ok: boolean; message: string },
  returnTo = "/portal/recruiting"
) {
  const safeReturnTo = returnTo.startsWith("/portal/recruiting")
    ? returnTo
    : "/portal/recruiting";
  const params = new URLSearchParams({
    status: result.ok ? "success" : "error",
    message: result.message
  });

  if (result.ok) {
    revalidatePath("/portal/recruiting");
    revalidatePath("/portal/recruiting/jobs");
    revalidatePath("/portal/recruiting/candidates");
    revalidatePath("/portal/recruiting/pipeline");
    revalidatePath("/portal/recruiting/boards");
    revalidatePath("/portal/recruiting/submissions");
    revalidatePath("/portal/recruiting/admin");
    revalidatePath(safeReturnTo);
  }

  redirect(`${safeReturnTo}?${params.toString()}` as never);
}

export async function createRecruitingJobAction(formData: FormData) {
  const result = await createRecruitingJob({
    internalJobId: String(formData.get("internalJobId") ?? ""),
    title: String(formData.get("title") ?? ""),
    clientName: String(formData.get("clientName") ?? ""),
    department: String(formData.get("department") ?? ""),
    location: String(formData.get("location") ?? ""),
    priority: String(formData.get("priority") ?? ""),
    status: String(formData.get("status") ?? ""),
    description: String(formData.get("description") ?? "")
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting"));
}

export async function createRecruitingCandidateAction(formData: FormData) {
  const result = await createRecruitingCandidate({
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    source: String(formData.get("source") ?? ""),
    location: String(formData.get("location") ?? ""),
    skillsSummary: String(formData.get("skillsSummary") ?? ""),
    resumeUrl: String(formData.get("resumeUrl") ?? ""),
    resumeFileName: String(formData.get("resumeFileName") ?? ""),
    candidateStatus: String(formData.get("candidateStatus") ?? ""),
    ownerName: String(formData.get("ownerName") ?? "")
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting"));
}

export async function createRecruitingApplicationAction(formData: FormData) {
  const result = await createRecruitingApplication({
    requisitionId: String(formData.get("requisitionId") ?? ""),
    candidateId: String(formData.get("candidateId") ?? ""),
    stage: String(formData.get("stage") ?? "")
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting"));
}

export async function createRecruitingJobNoteAction(formData: FormData) {
  const result = await createRecruitingJobNote({
    requisitionId: String(formData.get("requisitionId") ?? ""),
    authorName: String(formData.get("authorName") ?? ""),
    note: String(formData.get("note") ?? "")
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting"));
}

export async function createRecruitingJobBoardPostingAction(formData: FormData) {
  const result = await createRecruitingJobBoardPosting({
    requisitionId: String(formData.get("requisitionId") ?? ""),
    boardName: String(formData.get("boardName") ?? ""),
    providerKey: String(formData.get("providerKey") ?? ""),
    postingStatus: String(formData.get("postingStatus") ?? ""),
    expiresAt: String(formData.get("expiresAt") ?? "")
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting"));
}

export async function publishRecruitingJobBoardsAction(formData: FormData) {
  const userContext = await getPortalUserContext();
  const result = await publishRecruitingJobToBoards({
    requisitionId: String(formData.get("requisitionId") ?? ""),
    providerKeys: formData
      .getAll("providerKeys")
      .map((value) => String(value))
      .filter(Boolean),
    actorEmail: userContext.email
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting"));
}

export async function refreshRecruitingBoardStatusAction(formData: FormData) {
  const userContext = await getPortalUserContext();
  const result = await refreshRecruitingJobBoardStatus({
    requisitionId: String(formData.get("requisitionId") ?? ""),
    providerKey: String(formData.get("providerKey") ?? ""),
    actorEmail: userContext.email
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting/boards"));
}

export async function ingestRecruitingBoardApplicantsAction(formData: FormData) {
  const userContext = await getPortalUserContext();
  const result = await ingestRecruitingJobBoardApplicants({
    requisitionId: String(formData.get("requisitionId") ?? ""),
    providerKey: String(formData.get("providerKey") ?? ""),
    actorEmail: userContext.email
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting/boards"));
}

export async function retryRecruitingBoardSyncRunAction(formData: FormData) {
  const userContext = await getPortalUserContext();
  const result = await retryRecruitingBoardSyncRun({
    syncRunId: String(formData.get("syncRunId") ?? ""),
    actorEmail: userContext.email
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting/boards"));
}

export async function acknowledgeRecruitingBoardWarningsAction(formData: FormData) {
  const result = await acknowledgeRecruitingBoardWarnings({
    requisitionId: String(formData.get("requisitionId") ?? ""),
    providerKey: String(formData.get("providerKey") ?? "")
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting/boards"));
}

export async function createRecruitingSubmissionAction(formData: FormData) {
  const userContext = await getPortalUserContext();
  const result = await createRecruitingSubmission({
    applicationId: String(formData.get("applicationId") ?? ""),
    submittedTo: String(formData.get("submittedTo") ?? ""),
    templateName: String(formData.get("templateName") ?? ""),
    presetKey: String(formData.get("presetKey") ?? ""),
    status: String(formData.get("status") ?? ""),
    sentAt: String(formData.get("sentAt") ?? ""),
    redactedFields: String(formData.get("redactedFields") ?? ""),
    summaryOverride: String(formData.get("summaryOverride") ?? ""),
    recruiterNotes: String(formData.get("recruiterNotes") ?? ""),
    deliveryRecipients: String(formData.get("deliveryRecipients") ?? ""),
    recruiterOwnerName: userContext.displayName ?? userContext.email ?? "",
    recruiterOwnerEmail: userContext.email ?? ""
  });

  if (result.ok && "submissionId" in result && result.submissionId) {
    redirectWithResult(
      result,
      `/portal/recruiting/submissions/${result.submissionId}`
    );
  }

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting/submissions"));
}

export async function updateRecruitingSubmissionAction(formData: FormData) {
  const userContext = await getPortalUserContext();
  const result = await updateRecruitingSubmission({
    submissionId: String(formData.get("submissionId") ?? ""),
    applicationId: String(formData.get("applicationId") ?? ""),
    submittedTo: String(formData.get("submittedTo") ?? ""),
    templateName: String(formData.get("templateName") ?? ""),
    presetKey: String(formData.get("presetKey") ?? ""),
    status: String(formData.get("status") ?? ""),
    sentAt: String(formData.get("sentAt") ?? ""),
    redactedFields: String(formData.get("redactedFields") ?? ""),
    summaryOverride: String(formData.get("summaryOverride") ?? ""),
    recruiterNotes: String(formData.get("recruiterNotes") ?? ""),
    deliveryRecipients: String(formData.get("deliveryRecipients") ?? ""),
    recruiterOwnerName: userContext.displayName ?? userContext.email ?? "",
    recruiterOwnerEmail: userContext.email ?? ""
  });

  redirectWithResult(
    result,
    String(formData.get("returnTo") ?? "/portal/recruiting/submissions")
  );
}

export async function requestRecruitingSubmissionApprovalAction(formData: FormData) {
  const result = await requestRecruitingSubmissionApproval({
    submissionId: String(formData.get("submissionId") ?? "")
  });

  redirectWithResult(
    result,
    String(formData.get("returnTo") ?? "/portal/recruiting/submissions")
  );
}

export async function approveRecruitingSubmissionAction(formData: FormData) {
  const userContext = await getPortalUserContext();
  const result = await approveRecruitingSubmission({
    submissionId: String(formData.get("submissionId") ?? ""),
    approverName: userContext.displayName ?? userContext.email ?? "",
    approverEmail: userContext.email ?? "",
    approvalNotes: String(formData.get("approvalNotes") ?? "")
  });

  redirectWithResult(
    result,
    String(formData.get("returnTo") ?? "/portal/recruiting/submissions")
  );
}

export async function returnRecruitingSubmissionAction(formData: FormData) {
  const userContext = await getPortalUserContext();
  const result = await returnRecruitingSubmission({
    submissionId: String(formData.get("submissionId") ?? ""),
    approverName: userContext.displayName ?? userContext.email ?? "",
    approverEmail: userContext.email ?? "",
    returnReason: String(formData.get("returnReason") ?? "")
  });

  redirectWithResult(
    result,
    String(formData.get("returnTo") ?? "/portal/recruiting/submissions")
  );
}

export async function deliverRecruitingSubmissionAction(formData: FormData) {
  const userContext = await getPortalUserContext();
  const result = await deliverRecruitingSubmission({
    submissionId: String(formData.get("submissionId") ?? ""),
    deliveryMode:
      String(formData.get("deliveryMode") ?? "manual") === "graph" ? "graph" : "manual",
    deliveryRecipients: String(formData.get("deliveryRecipients") ?? ""),
    actorName: userContext.displayName ?? userContext.email ?? "",
    actorEmail: userContext.email ?? ""
  });

  redirectWithResult(
    result,
    String(formData.get("returnTo") ?? "/portal/recruiting/submissions")
  );
}

export async function createRecruitingCandidateNoteAction(formData: FormData) {
  const result = await createRecruitingCandidateNote({
    candidateId: String(formData.get("candidateId") ?? ""),
    authorName: String(formData.get("authorName") ?? ""),
    note: String(formData.get("note") ?? "")
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting"));
}

export async function updateRecruitingApplicationStageAction(formData: FormData) {
  const result = await updateRecruitingApplicationStage({
    applicationId: String(formData.get("applicationId") ?? ""),
    stage: String(formData.get("stage") ?? ""),
    note: String(formData.get("note") ?? ""),
    actorName: String(formData.get("actorName") ?? "")
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting"));
}

export async function updateRecruitingJobAction(formData: FormData) {
  const result = await updateRecruitingJob({
    jobId: String(formData.get("jobId") ?? ""),
    internalJobId: String(formData.get("internalJobId") ?? ""),
    title: String(formData.get("title") ?? ""),
    clientName: String(formData.get("clientName") ?? ""),
    department: String(formData.get("department") ?? ""),
    location: String(formData.get("location") ?? ""),
    priority: String(formData.get("priority") ?? ""),
    status: String(formData.get("status") ?? ""),
    description: String(formData.get("description") ?? "")
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting/jobs"));
}

export async function archiveRecruitingJobAction(formData: FormData) {
  const result = await archiveRecruitingJob({
    jobId: String(formData.get("jobId") ?? "")
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting/jobs"));
}

export async function updateRecruitingCandidateAction(formData: FormData) {
  const result = await updateRecruitingCandidate({
    candidateId: String(formData.get("candidateId") ?? ""),
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    source: String(formData.get("source") ?? ""),
    location: String(formData.get("location") ?? ""),
    skillsSummary: String(formData.get("skillsSummary") ?? ""),
    resumeUrl: String(formData.get("resumeUrl") ?? ""),
    resumeFileName: String(formData.get("resumeFileName") ?? ""),
    candidateStatus: String(formData.get("candidateStatus") ?? ""),
    ownerName: String(formData.get("ownerName") ?? ""),
    profileFreshnessDays: String(formData.get("profileFreshnessDays") ?? "")
  });

  redirectWithResult(
    result,
    String(formData.get("returnTo") ?? "/portal/recruiting/candidates")
  );
}

export async function createRecruitingInterviewFeedbackAction(formData: FormData) {
  const result = await createRecruitingInterviewFeedback({
    applicationId: String(formData.get("applicationId") ?? ""),
    interviewerName: String(formData.get("interviewerName") ?? ""),
    recommendation: String(formData.get("recommendation") ?? ""),
    notes: String(formData.get("notes") ?? "")
  });

  redirectWithResult(
    result,
    String(formData.get("returnTo") ?? "/portal/recruiting/pipeline")
  );
}

export async function saveRecruitingSettingAction(formData: FormData) {
  const userContext = await getPortalUserContext();

  if (!canManageRecruitingAdmin(userContext)) {
    redirectWithResult(
      { ok: false, message: "Recruiting admin permissions are required." },
      String(formData.get("returnTo") ?? "/portal/recruiting/admin")
    );
  }

  const result = await savePlatformSetting({
    key: String(formData.get("key") ?? ""),
    value: String(formData.get("value") ?? ""),
    scope: "recruiting",
    description: String(formData.get("description") ?? ""),
    actorEmail: userContext.email
  });

  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting/admin"));
}

export async function importRecruitingJobsCsvAction(formData: FormData) {
  const userContext = await getPortalUserContext();

  if (!canManageRecruitingImports(userContext)) {
    redirectWithResult(
      { ok: false, message: "Recruiting import/export permissions are required." },
      String(formData.get("returnTo") ?? "/portal/recruiting/admin")
    );
  }

  const result = await importRecruitingJobsCsv(
    String(formData.get("csvText") ?? ""),
    userContext.email
  );
  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting/admin"));
}

export async function importRecruitingCandidatesCsvAction(formData: FormData) {
  const userContext = await getPortalUserContext();

  if (!canManageRecruitingImports(userContext)) {
    redirectWithResult(
      { ok: false, message: "Recruiting import/export permissions are required." },
      String(formData.get("returnTo") ?? "/portal/recruiting/admin")
    );
  }

  const result = await importRecruitingCandidatesCsv(
    String(formData.get("csvText") ?? ""),
    userContext.email
  );
  redirectWithResult(result, String(formData.get("returnTo") ?? "/portal/recruiting/admin"));
}

export async function retryRecruitingSubmissionDeliveryAction(formData: FormData) {
  const userContext = await getPortalUserContext();
  const result = await retryRecruitingSubmissionDelivery({
    submissionId: String(formData.get("submissionId") ?? ""),
    actorName: userContext.displayName ?? userContext.email ?? "",
    actorEmail: userContext.email ?? ""
  });

  redirectWithResult(
    result,
    String(formData.get("returnTo") ?? "/portal/recruiting/submissions")
  );
}

export async function exportRecruitingCsvAction(formData: FormData) {
  const kind = String(formData.get("kind") ?? "jobs");
  redirect(
    `/api/recruiting/export?kind=${encodeURIComponent(kind)}` as never
  );
}
