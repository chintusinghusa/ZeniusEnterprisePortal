import { AccessDenied } from "@/components/access-denied";
import { SectionCard } from "@/components/cards";
import { RecruitingDraftForm } from "@/components/recruiting-draft-form";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import {
  getRecruitingHealthSummary,
  getRecruitingImportBatches,
  getRecruitingOperationJobs
} from "@/features/recruiting/admin";
import { canManageRecruitingAdmin, canManageRecruitingImports } from "@/features/recruiting/permissions";
import { getRecruitingSettings } from "@/features/recruiting/settings";

import {
  exportRecruitingCsvAction,
  importRecruitingCandidatesCsvAction,
  importRecruitingJobsCsvAction,
  saveRecruitingSettingAction
} from "../actions";

export default async function RecruitingAdminPage() {
  const [userContext, settings, health, importBatches, operationJobs] = await Promise.all([
    getPortalUserContext(),
    getRecruitingSettings(),
    getRecruitingHealthSummary(),
    getRecruitingImportBatches(),
    getRecruitingOperationJobs()
  ]);
  const accessState = await getFeatureGovernanceState(userContext, "recruiting-ats");
  const canAdmin = canManageRecruitingAdmin(userContext);
  const canImport = canManageRecruitingImports(userContext);

  if (!accessState.routeAllowed || !canAdmin) {
    return (
      <AccessDenied
        title="ATS admin access is limited to recruiting managers and platform admins"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant recruiting admin permissions in employee profiles to open ATS administration.`}
      />
    );
  }

  return (
    <div className="two-column-grid">
      <SectionCard
        title="ATS module health"
        description="This page keeps ATS-specific configuration and operations inside the platform-managed model."
      >
        <ul>
          <li>Board connector status: {health.boardConnectorStatus}</li>
          <li>{health.boardConnectorSummary}</li>
          <li>Settings configured: {health.settingsConfigured ? "Yes" : "No"}</li>
          <li>Import/export ready: {health.importExportReady ? "Yes" : "No"}</li>
          <li>Stale postings: {health.stalePostingCount}</li>
          <li>Open board issues: {health.unresolvedBoardIssueCount}</li>
          <li>Draft submissions: {health.draftSubmissionCount}</li>
          <li>Approvals pending: {health.approvalsPendingCount}</li>
          <li>Send failures: {health.sendFailuresCount}</li>
          <li>Queued ATS operations: {health.queuedOperationCount}</li>
          <li>Failed ATS operations: {health.failedOperationCount}</li>
          <li>Import batches with issues: {health.unresolvedImportIssueCount}</li>
          <li>Provider backlog: {health.providerBacklogCount}</li>
          <li>Graph delivery ready: {health.graphDeliveryReady ? "Yes" : "No"}</li>
          <li>Draft persistence available: {health.draftPersistenceAvailable ? "Yes" : "No"}</li>
          <li>Session configured: {health.sessionConfigured ? "Yes" : "No"}</li>
          <li>Recovery enabled: {health.recoveryEnabled ? "Yes" : "No"}</li>
        </ul>
      </SectionCard>

      <SectionCard
        title="Stage definitions"
        description="Persist stage definitions through platform settings so recruiting can evolve process without editing code."
      >
        <RecruitingDraftForm
          action={saveRecruitingSettingAction}
          draftKey="recruiting:admin:stage-definitions"
        >
          <input type="hidden" name="key" value="recruiting.stageDefinitions" />
          <input type="hidden" name="returnTo" value="/portal/recruiting/admin" />
          <label className="field">
            <span>Definition JSON</span>
            <textarea
              name="value"
              rows={10}
              defaultValue={JSON.stringify(settings.stageDefinitions, null, 2)}
            />
          </label>
          <label className="field">
            <span>Description</span>
            <input
              name="description"
              type="text"
              defaultValue="ATS stage definitions, color tokens, and interviewer visibility."
            />
          </label>
          <button type="submit" className="button">Save Stage Definitions</button>
        </RecruitingDraftForm>
      </SectionCard>

      <SectionCard
        title="Submission templates"
        description="Templates and redaction presets are ATS-local settings backed by the platform settings table."
      >
        <RecruitingDraftForm
          action={saveRecruitingSettingAction}
          draftKey="recruiting:admin:submission-templates"
        >
          <input type="hidden" name="key" value="recruiting.submissionTemplates" />
          <input type="hidden" name="returnTo" value="/portal/recruiting/admin" />
          <label className="field">
            <span>Template JSON</span>
            <textarea
              name="value"
              rows={10}
              defaultValue={JSON.stringify(settings.submissionTemplates, null, 2)}
            />
          </label>
          <label className="field">
            <span>Description</span>
            <input
              name="description"
              type="text"
              defaultValue="ATS client submission templates."
            />
          </label>
          <button type="submit" className="button">Save Templates</button>
        </RecruitingDraftForm>
        <RecruitingDraftForm
          action={saveRecruitingSettingAction}
          draftKey="recruiting:admin:redaction-presets"
        >
          <input type="hidden" name="key" value="recruiting.redactionPresets" />
          <input type="hidden" name="returnTo" value="/portal/recruiting/admin" />
          <label className="field">
            <span>Redaction preset JSON</span>
            <textarea
              name="value"
              rows={8}
              defaultValue={JSON.stringify(settings.redactionPresets, null, 2)}
            />
          </label>
          <label className="field">
            <span>Description</span>
            <input
              name="description"
              type="text"
              defaultValue="ATS client-safe redaction presets."
            />
          </label>
          <button type="submit" className="button">Save Redaction Presets</button>
        </RecruitingDraftForm>
      </SectionCard>

      <SectionCard
        title="Boards and saved filters"
        description="Default board providers and saved search presets are also platform-backed settings."
      >
        <RecruitingDraftForm
          action={saveRecruitingSettingAction}
          draftKey="recruiting:admin:default-board-providers"
        >
          <input type="hidden" name="key" value="recruiting.defaultBoardProviders" />
          <input type="hidden" name="returnTo" value="/portal/recruiting/admin" />
          <label className="field">
            <span>Default boards JSON</span>
            <textarea
              name="value"
              rows={5}
              defaultValue={JSON.stringify(settings.defaultBoardProviders, null, 2)}
            />
          </label>
          <label className="field">
            <span>Description</span>
            <input
              name="description"
              type="text"
              defaultValue="Default board provider keys for ATS publishing."
            />
          </label>
          <button type="submit" className="button">Save Default Boards</button>
        </RecruitingDraftForm>
        <RecruitingDraftForm
          action={saveRecruitingSettingAction}
          draftKey="recruiting:admin:saved-search-presets"
        >
          <input type="hidden" name="key" value="recruiting.savedSearchPresets" />
          <input type="hidden" name="returnTo" value="/portal/recruiting/admin" />
          <label className="field">
            <span>Saved search preset JSON</span>
            <textarea
              name="value"
              rows={5}
              defaultValue={JSON.stringify(settings.savedSearchPresets, null, 2)}
            />
          </label>
          <label className="field">
            <span>Description</span>
            <input
              name="description"
              type="text"
              defaultValue="Recruiter saved filter presets."
            />
          </label>
          <button type="submit" className="button">Save Search Presets</button>
        </RecruitingDraftForm>
      </SectionCard>

      <SectionCard
        title="Import and export"
        description="Legacy migration and coexistence now flow through ATS admin instead of ad hoc database operations."
      >
        <RecruitingDraftForm
          action={importRecruitingJobsCsvAction}
          draftKey="recruiting:admin:import-jobs"
        >
          <input type="hidden" name="returnTo" value="/portal/recruiting/admin" />
          <label className="field">
            <span>Import jobs CSV</span>
            <textarea
              name="csvText"
              rows={8}
              placeholder="internalJobId,title,clientName,department,location,priority,status,description"
            />
          </label>
          <button type="submit" className="button" disabled={!canImport}>
            {canImport ? "Import Jobs" : "Import/Export Role Required"}
          </button>
        </RecruitingDraftForm>
        <RecruitingDraftForm
          action={importRecruitingCandidatesCsvAction}
          draftKey="recruiting:admin:import-candidates"
        >
          <input type="hidden" name="returnTo" value="/portal/recruiting/admin" />
          <label className="field">
            <span>Import candidates CSV</span>
            <textarea
              name="csvText"
              rows={8}
              placeholder="fullName,email,phone,source,location,skillsSummary,resumeUrl,resumeFileName,candidateStatus,ownerName"
            />
          </label>
          <button type="submit" className="button" disabled={!canImport}>
            {canImport ? "Import Candidates" : "Import/Export Role Required"}
          </button>
        </RecruitingDraftForm>
        <div className="detail-grid">
          {["jobs", "candidates", "applications", "submissions"].map((kind) => (
            <form key={kind} action={exportRecruitingCsvAction}>
              <input type="hidden" name="kind" value={kind} />
              <button type="submit" className="button-secondary">
                Export {kind}
              </button>
            </form>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Import batch history"
        description="CSV imports now create ATS operation records and durable batch summaries with row-level error visibility."
      >
        <div className="list-stack">
          {importBatches.length > 0 ? (
            importBatches.map((batch) => (
              <article key={batch.id} className="timeline-item">
                <div className="timeline-meta">
                  <strong>
                    {batch.entity} import · {batch.status}
                  </strong>
                  <span>
                    {batch.importedCount}/{batch.rowCount} imported
                    {batch.completedAt ? ` · completed ${new Date(batch.completedAt).toLocaleString()}` : ""}
                  </span>
                </div>
                <p>
                  Failed rows: {batch.failedCount}
                  {batch.actorEmail ? ` · requested by ${batch.actorEmail}` : ""}
                </p>
                {batch.errors.length > 0 ? (
                  <ul>
                    {batch.errors.slice(0, 5).map((error) => (
                      <li key={error}>{error}</li>
                    ))}
                  </ul>
                ) : null}
              </article>
            ))
          ) : (
            <p>No ATS import batches have been recorded yet.</p>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="ATS operations ledger"
        description="Queued, running, completed, and failed ATS jobs now use the shared platform runtime."
      >
        <div className="list-stack">
          {operationJobs.length > 0 ? (
            operationJobs.map((job) => (
              <article key={job.id} className="timeline-item">
                <div className="timeline-meta">
                  <strong>
                    {job.label} · {job.status}
                  </strong>
                  <span>
                    {job.jobTitle ?? job.providerKey ?? job.importBatchId ?? "ATS runtime"}
                    {job.nextRetryAt ? ` · next retry ${new Date(job.nextRetryAt).toLocaleString()}` : ""}
                  </span>
                </div>
                <p>
                  Retries: {job.retryCount}
                  {job.failureReason ? ` · ${job.failureReason}` : ""}
                </p>
              </article>
            ))
          ) : (
            <p>No ATS operation jobs have been recorded yet.</p>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
