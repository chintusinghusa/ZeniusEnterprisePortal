import Link from "next/link";
import type { Route } from "next";

import { AccessDenied } from "@/components/access-denied";
import { SectionCard } from "@/components/cards";
import { RecruitingDraftForm } from "@/components/recruiting-draft-form";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/config/env";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { canManageRecruitingCandidates } from "@/features/recruiting/permissions";
import { getRecruitingDashboardData } from "@/features/recruiting/search";

import { createRecruitingCandidateAction } from "../actions";

export default async function RecruitingCandidatesPage() {
  const [userContext, dashboardData] = await Promise.all([
    getPortalUserContext(),
    getRecruitingDashboardData()
  ]);
  const accessState = await getFeatureGovernanceState(userContext, "recruiting-ats");
  const canWrite =
    hasSupabaseConfig() &&
    hasSupabaseServiceRole() &&
    canManageRecruitingCandidates(userContext) &&
    accessState.actionsEnabled;

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Recruiting access is limited to recruiting and admin roles"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant recruiting permissions in employee profiles to open ATS candidates.`}
      />
    );
  }

  return (
    <div className="two-column-grid">
      <SectionCard
        title="Candidate inventory"
        description="Candidate records now include resume metadata, owner assignment, and profile status."
      >
        <table>
          <thead>
            <tr>
              <th>Candidate</th>
              <th>Status</th>
              <th>Owner</th>
              <th>Freshness</th>
            </tr>
          </thead>
          <tbody>
            {dashboardData.candidates.map((candidate) => (
              <tr key={candidate.id}>
                <td>
                  <Link
                    href={`/portal/recruiting/candidates/${candidate.id}` as Route}
                    className="table-link"
                  >
                    {candidate.fullName}
                  </Link>
                </td>
                <td>{candidate.candidateStatus ?? "Active"}</td>
                <td>{candidate.ownerName ?? "Unassigned"}</td>
                <td>
                  {candidate.profileFreshnessDays === null
                    ? "Unknown"
                    : `${candidate.profileFreshnessDays} days`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>

      <SectionCard
        title="Add candidate"
        description="This keeps candidate database creation in its own route and preserves the ATS overview for decision-making."
      >
        <RecruitingDraftForm
          action={createRecruitingCandidateAction}
          draftKey="recruiting:candidates:create"
        >
          <label className="field">
            <span>Full name</span>
            <input name="fullName" type="text" placeholder="Taylor Brooks" required />
          </label>
          <label className="field">
            <span>Email</span>
            <input name="email" type="email" placeholder="taylor@example.com" />
          </label>
          <label className="field">
            <span>Phone</span>
            <input name="phone" type="text" placeholder="202-555-0147" />
          </label>
          <label className="field">
            <span>Source</span>
            <input name="source" type="text" placeholder="Referral, LinkedIn, ClearanceJobs" />
          </label>
          <label className="field">
            <span>Location</span>
            <input name="location" type="text" placeholder="Baltimore, MD" />
          </label>
          <label className="field">
            <span>Resume URL</span>
            <input name="resumeUrl" type="url" placeholder="https://example.com/resume.pdf" />
          </label>
          <label className="field">
            <span>Resume file name</span>
            <input name="resumeFileName" type="text" placeholder="taylor-brooks-resume.pdf" />
          </label>
          <label className="field">
            <span>Candidate status</span>
            <input name="candidateStatus" type="text" placeholder="Active, Hold, Submitted" />
          </label>
          <label className="field">
            <span>Owner</span>
            <input name="ownerName" type="text" placeholder="Talent Team" />
          </label>
          <label className="field">
            <span>Skills summary</span>
            <textarea
              name="skillsSummary"
              rows={4}
              placeholder="AWS, Kubernetes, TS/SCI, proposal support, healthcare analytics."
            />
          </label>
          <button type="submit" className="button" disabled={!canWrite}>
            {canWrite ? "Save Candidate" : "Candidates Manage Role + Supabase Service Role Required"}
          </button>
        </RecruitingDraftForm>
      </SectionCard>
    </div>
  );
}
