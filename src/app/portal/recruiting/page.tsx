import Link from "next/link";
import type { Route } from "next";

import { AccessDenied } from "@/components/access-denied";
import { MetricCard, SectionCard } from "@/components/cards";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import {
  filterRecruitingDashboardData,
  getRecruitingCandidateDetail,
  getRecruitingDashboardData,
  getRecruitingHealthSummary,
  getRecruitingJobShortlists,
  getRecruitingPipelineSummary
} from "@/features/recruiting/data";
import { getPriorityTone } from "@/features/recruiting/catalog";
import { getRecruitingSettings } from "@/features/recruiting/settings";

type RecruitingPageProps = {
  searchParams?: Promise<{
    status?: string;
    message?: string;
    q?: string;
    skillsQuery?: string;
    stage?: string;
    location?: string;
    source?: string;
    recency?: string;
  }>;
};

export default async function RecruitingPage({ searchParams }: RecruitingPageProps) {
  const fallbackSearchParams: NonNullable<RecruitingPageProps["searchParams"]> =
    Promise.resolve({});
  const [userContext, dashboardData, jobShortlists, settings, health, resolvedSearchParams] =
    await Promise.all([
      getPortalUserContext(),
      getRecruitingDashboardData(),
      getRecruitingJobShortlists(),
      getRecruitingSettings(),
      getRecruitingHealthSummary(),
      searchParams ?? fallbackSearchParams
    ]);
  const accessState = await getFeatureGovernanceState(userContext, "recruiting-ats");

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Recruiting access is limited to recruiting and admin roles"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant recruiting permissions in employee profiles to open this module.`}
      />
    );
  }

  const filteredData = filterRecruitingDashboardData(dashboardData, {
    q: resolvedSearchParams.q,
    skillsQuery: resolvedSearchParams.skillsQuery,
    stage: resolvedSearchParams.stage,
    location: resolvedSearchParams.location,
    source: resolvedSearchParams.source,
    recency: resolvedSearchParams.recency
  });
  const spotlightCandidate = filteredData.candidates[0] ?? null;
  const spotlightCandidateDetail = spotlightCandidate
    ? await getRecruitingCandidateDetail(spotlightCandidate.id)
    : null;
  const stageSummary = getRecruitingPipelineSummary(
    filteredData.applications,
    settings.stageDefinitions
  );
  const activeFiltersCount = [
    resolvedSearchParams.q,
    resolvedSearchParams.skillsQuery,
    resolvedSearchParams.stage,
    resolvedSearchParams.location,
    resolvedSearchParams.source,
    resolvedSearchParams.recency
  ].filter(Boolean).length;

  return (
    <div>
      <section className="metrics-grid">
        <MetricCard
          label="Open jobs"
          value={String(
            filteredData.jobs.filter(
              (job) => !job.archivedAt && job.status.toLowerCase() === "open"
            ).length
          )}
          detail="Open requisitions surfaced from the platform-aligned ATS domain."
        />
        <MetricCard
          label="Candidates"
          value={String(filteredData.candidates.length)}
          detail="Searchable profiles with resume metadata, freshness, and ownership."
        />
        <MetricCard
          label="Pipeline items"
          value={String(filteredData.applications.length)}
          detail="Application workload across recruiter and interviewer stages."
        />
        <MetricCard
          label="Submissions"
          value={String(filteredData.submissions.length)}
          detail="Draft, reviewed, and sent submission packages."
        />
        <MetricCard
          label="Board issues"
          value={String(health.stalePostingCount)}
          detail="Expired or stale board postings requiring recruiter attention."
        />
        <MetricCard
          label="Settings"
          value={health.settingsConfigured ? "Ready" : "Needs setup"}
          detail="Templates, redaction presets, and stage definitions."
        />
      </section>

      <section className="two-column-grid">
        <SectionCard
          title="ATS operating model"
          description="The recruiting feature now uses platform-native subroutes so jobs, candidates, pipeline, boards, submissions, and admin controls can evolve independently."
        >
          <div className={`status-banner ${resolvedSearchParams.status === "error" ? "status-banner-error" : ""}`}>
            <strong>ATS mode:</strong> {dashboardData.source === "supabase" ? "Supabase-backed" : "demo fallback"}
            <span>
              {resolvedSearchParams.message ??
                `Rollout ${accessState.rolloutState}. Provisioning ${accessState.provisioningState}.`}
            </span>
          </div>
          <ul>
            <li>BRD coverage spans jobs, candidates, pipeline, boards, submissions, notes, search, and ATS admin operations.</li>
            <li>Subroutes now separate focused workflows without changing the top-level ATS entrypoint.</li>
            <li>RBAC currently resolves you as {roleLabels[userContext.role]}.</li>
            <li>Connector-aware health can now be surfaced in ATS pages and the platform admin console.</li>
          </ul>
        </SectionCard>

        <SectionCard
          title="Recruiter search"
          description="Search now combines fuzzy matching with Boolean skills filtering for recruiter-grade retrieval."
        >
          <form action="/portal/recruiting" className="search-grid">
            <label className="field">
              <span>Search</span>
              <input
                name="q"
                type="text"
                placeholder="Candidate, client, skills, job ID, or keyword"
                defaultValue={resolvedSearchParams.q ?? ""}
              />
            </label>
            <label className="field">
              <span>Skills Boolean</span>
              <input
                name="skillsQuery"
                type="text"
                placeholder="aws AND kubernetes OR terraform"
                defaultValue={resolvedSearchParams.skillsQuery ?? ""}
              />
            </label>
            <label className="field">
              <span>Stage</span>
              <select name="stage" defaultValue={resolvedSearchParams.stage ?? ""}>
                <option value="">All stages</option>
                {settings.stageDefinitions.map((definition) => (
                  <option key={definition.key} value={definition.label}>
                    {definition.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Location</span>
              <input
                name="location"
                type="text"
                placeholder="Remote, DC, Baltimore"
                defaultValue={resolvedSearchParams.location ?? ""}
              />
            </label>
            <label className="field">
              <span>Source</span>
              <input
                name="source"
                type="text"
                placeholder="Referral, LinkedIn, ClearanceJobs"
                defaultValue={resolvedSearchParams.source ?? ""}
              />
            </label>
            <label className="field">
              <span>Recency</span>
              <select name="recency" defaultValue={resolvedSearchParams.recency ?? ""}>
                <option value="">Any time</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
              </select>
            </label>
            <div className="search-actions">
              <button type="submit" className="button">
                Apply Filters
              </button>
              <a href="/portal/recruiting" className="button-secondary">
                Reset
              </a>
            </div>
          </form>
          <ul>
            <li>Active filters: {activeFiltersCount}</li>
            <li>Boolean skill queries support `AND`, `OR`, and `NOT` matching against candidate skills and role descriptions.</li>
            <li>Saved search presets are configured in ATS Admin and surfaced through platform settings.</li>
          </ul>
        </SectionCard>

        <SectionCard
          title="Pipeline overview"
          description="Stage counts are now derived from ATS settings so recruiting can evolve workflow definitions without code changes."
        >
          <div className="insight-grid">
            {stageSummary.map((stage) => (
              <article key={stage.stage} className="insight-card">
                <strong>{stage.stage}</strong>
                <p>{stage.count} active applications</p>
                <p>{stage.interviewerVisible ? "Interviewer visible" : "Recruiter-only"}</p>
              </article>
            ))}
          </div>
          <p>
            <Link href={"/portal/recruiting/pipeline" as Route} className="table-link">
              Open dedicated pipeline view
            </Link>
          </p>
        </SectionCard>

        <SectionCard
          title="Spotlight candidate"
          description="Matching remains transparent and now sits alongside the rest of the modular ATS routes."
        >
          {spotlightCandidateDetail ? (
            <div className="list-stack">
              <div className="match-header">
                <strong>{spotlightCandidateDetail.candidate.fullName}</strong>
                <span>
                  {spotlightCandidateDetail.candidate.ownerName ?? "Unassigned owner"} •{" "}
                  {spotlightCandidateDetail.candidate.candidateStatus ?? "Active"}
                </span>
              </div>
              {spotlightCandidateDetail.matches.map((match) => (
                <article key={match.jobId} className="match-card">
                  <div className="match-score">{match.score}</div>
                  <div className="match-copy">
                    <strong>{match.jobTitle}</strong>
                    <p>{match.clientName ?? "Internal / client not set"}</p>
                    <p>{match.reasons.join(" • ")}</p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p>No candidate data is available to score right now.</p>
          )}
        </SectionCard>

        <SectionCard
          title="Priority requisitions"
          description="Quick preview of the requisitions that matter most, with direct links into the dedicated jobs view."
        >
          <div className="list-stack">
            {filteredData.jobs.slice(0, 5).map((job) => (
              <article key={job.id} className="timeline-item">
                <div className="timeline-meta">
                  <strong>
                    <Link
                      href={`/portal/recruiting/jobs/${job.id}` as Route}
                      className="table-link"
                    >
                      {job.title}
                    </Link>
                  </strong>
                  <span>
                    <span className={`status-chip ${getPriorityTone(job.priority)}`}>
                      {job.priority}
                    </span>
                    {job.clientName ? ` • ${job.clientName}` : ""}
                  </span>
                </div>
                <p>{job.description ?? "Description not available yet."}</p>
              </article>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Job shortlists"
          description="Open roles now have a dedicated jobs route, but the overview still shows ranked candidate shortlists."
        >
          <div className="list-stack">
            {jobShortlists.slice(0, 3).map((shortlist) => (
              <article key={shortlist.jobId} className="shortlist-card">
                <div className="shortlist-head">
                  <div>
                    <strong>{shortlist.jobTitle}</strong>
                    <p>{shortlist.clientName ?? "Internal / client not set"}</p>
                  </div>
                  <span className={`status-chip ${getPriorityTone(shortlist.priority)}`}>
                    {shortlist.priority}
                  </span>
                </div>
                <div className="list-stack">
                  {shortlist.matches.map((match) => (
                    <article key={match.candidateId} className="match-card">
                      <div className="match-score">{match.score}</div>
                      <div className="match-copy">
                        <strong>
                          <Link
                            href={`/portal/recruiting/candidates/${match.candidateId}` as Route}
                            className="table-link"
                          >
                            {match.candidateName}
                          </Link>
                        </strong>
                        <p>
                          {match.location ?? "Location not set"}
                          {match.source ? ` • ${match.source}` : ""}
                        </p>
                        <p>{match.reasons.join(" • ")}</p>
                      </div>
                    </article>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </SectionCard>
      </section>
    </div>
  );
}
