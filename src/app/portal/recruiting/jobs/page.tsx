import Link from "next/link";
import type { Route } from "next";

import { AccessDenied } from "@/components/access-denied";
import { SectionCard } from "@/components/cards";
import { RecruitingDraftForm } from "@/components/recruiting-draft-form";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/config/env";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { getPriorityTone, recruitingPriorityOptions } from "@/features/recruiting/catalog";
import { canManageRecruitingJobs } from "@/features/recruiting/permissions";
import { getRecruitingDashboardData } from "@/features/recruiting/search";

import { createRecruitingJobAction } from "../actions";

export default async function RecruitingJobsPage() {
  const [userContext, dashboardData] = await Promise.all([
    getPortalUserContext(),
    getRecruitingDashboardData()
  ]);
  const accessState = await getFeatureGovernanceState(userContext, "recruiting-ats");
  const canWrite =
    hasSupabaseConfig() &&
    hasSupabaseServiceRole() &&
    canManageRecruitingJobs(userContext) &&
    accessState.actionsEnabled;

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Recruiting access is limited to recruiting and admin roles"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant recruiting permissions in employee profiles to open ATS jobs.`}
      />
    );
  }

  const activeJobs = dashboardData.jobs.filter((job) => !job.archivedAt);
  const archivedJobs = dashboardData.jobs.filter((job) => Boolean(job.archivedAt));

  return (
    <div className="two-column-grid">
      <SectionCard
        title="Job inventory"
        description="Manage requisitions with standardized priority, quick preview, and archive-aware routing."
      >
        <table>
          <thead>
            <tr>
              <th>Job ID</th>
              <th>Role</th>
              <th>Client</th>
              <th>Priority</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {activeJobs.map((job) => (
              <tr key={job.id}>
                <td>{job.internalJobId ?? "Not set"}</td>
                <td>
                  <Link href={`/portal/recruiting/jobs/${job.id}` as Route} className="table-link">
                    {job.title}
                  </Link>
                </td>
                <td>{job.clientName ?? "Not set"}</td>
                <td>
                  <span className={`status-chip ${getPriorityTone(job.priority)}`}>
                    {job.priority}
                  </span>
                </td>
                <td>{job.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul>
          <li>{activeJobs.length} active requisitions are currently visible.</li>
          <li>{archivedJobs.length} archived requisitions remain available for preview and export.</li>
          <li>Detailed edit/archive controls now live inside the job preview route.</li>
        </ul>
      </SectionCard>

      <SectionCard
        title="Create requisition"
        description="This keeps job creation focused here instead of mixing it into the ATS overview."
      >
        <RecruitingDraftForm action={createRecruitingJobAction} draftKey="recruiting:jobs:create">
          <label className="field">
            <span>Internal job ID</span>
            <input name="internalJobId" type="text" placeholder="ZEN-ATS-1042" />
          </label>
          <label className="field">
            <span>Job title</span>
            <input name="title" type="text" placeholder="Senior Platform Engineer" required />
          </label>
          <label className="field">
            <span>Client</span>
            <input name="clientName" type="text" placeholder="Department of Energy" />
          </label>
          <label className="field">
            <span>Department</span>
            <input name="department" type="text" placeholder="Client Delivery" />
          </label>
          <label className="field">
            <span>Location</span>
            <input name="location" type="text" placeholder="Washington, DC / Remote" />
          </label>
          <label className="field">
            <span>Priority</span>
            <select name="priority" defaultValue="Critical">
              {recruitingPriorityOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Status</span>
            <input name="status" type="text" placeholder="Open, On Hold, Archived" />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea
              name="description"
              rows={5}
              placeholder="Key responsibilities, required skills, and client context."
            />
          </label>
          <button type="submit" className="button" disabled={!canWrite}>
            {canWrite ? "Save Job" : "Jobs Manage Role + Supabase Service Role Required"}
          </button>
        </RecruitingDraftForm>
      </SectionCard>
    </div>
  );
}
