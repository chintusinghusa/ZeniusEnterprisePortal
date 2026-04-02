import { AccessDenied } from "@/components/access-denied";
import { SectionCard } from "@/components/cards";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { getRecruitingHealthSummary } from "@/features/recruiting/admin";
import { canManageRecruitingAdmin, canManageRecruitingImports } from "@/features/recruiting/permissions";
import { getRecruitingSettings } from "@/features/recruiting/settings";

import {
  exportRecruitingCsvAction,
  importRecruitingCandidatesCsvAction,
  importRecruitingJobsCsvAction,
  saveRecruitingSettingAction
} from "../actions";

export default async function RecruitingAdminPage() {
  const [userContext, settings, health] = await Promise.all([
    getPortalUserContext(),
    getRecruitingSettings(),
    getRecruitingHealthSummary()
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
          <li>Draft submissions: {health.draftSubmissionCount}</li>
        </ul>
      </SectionCard>

      <SectionCard
        title="Stage definitions"
        description="Persist stage definitions through platform settings so recruiting can evolve process without editing code."
      >
        <form action={saveRecruitingSettingAction} className="stack-form">
          <input type="hidden" name="key" value="recruiting.stageDefinitions" />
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
        </form>
      </SectionCard>

      <SectionCard
        title="Submission templates"
        description="Templates and redaction presets are ATS-local settings backed by the platform settings table."
      >
        <form action={saveRecruitingSettingAction} className="stack-form">
          <input type="hidden" name="key" value="recruiting.submissionTemplates" />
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
        </form>
        <form action={saveRecruitingSettingAction} className="stack-form">
          <input type="hidden" name="key" value="recruiting.redactionPresets" />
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
        </form>
      </SectionCard>

      <SectionCard
        title="Boards and saved filters"
        description="Default board providers and saved search presets are also platform-backed settings."
      >
        <form action={saveRecruitingSettingAction} className="stack-form">
          <input type="hidden" name="key" value="recruiting.defaultBoardProviders" />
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
        </form>
        <form action={saveRecruitingSettingAction} className="stack-form">
          <input type="hidden" name="key" value="recruiting.savedSearchPresets" />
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
        </form>
      </SectionCard>

      <SectionCard
        title="Import and export"
        description="Legacy migration and coexistence now flow through ATS admin instead of ad hoc database operations."
      >
        <form action={importRecruitingJobsCsvAction} className="stack-form">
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
        </form>
        <form action={importRecruitingCandidatesCsvAction} className="stack-form">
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
        </form>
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
    </div>
  );
}
