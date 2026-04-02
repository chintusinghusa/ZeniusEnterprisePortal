import { AccessDenied } from "@/components/access-denied";
import { SectionCard } from "@/components/cards";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/config/env";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { hasCapability, roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { listTeamingPartners, listTeamingPursuits } from "@/features/teaming-db/data";

import { createTeamingPartnerAction, createTeamingPursuitAction } from "./actions";

type TeamingDbPageProps = {
  searchParams?: Promise<{
    status?: string;
    message?: string;
  }>;
};

export default async function TeamingDbPage({ searchParams }: TeamingDbPageProps) {
  const fallbackSearchParams: NonNullable<TeamingDbPageProps["searchParams"]> =
    Promise.resolve({});
  const [userContext, { partners, source }, { pursuits }, resolvedSearchParams] = await Promise.all([
    getPortalUserContext(),
    listTeamingPartners(),
    listTeamingPursuits(),
    searchParams ?? fallbackSearchParams
  ]);
  const { status, message } = resolvedSearchParams;
  const accessState = await getFeatureGovernanceState(userContext, "teaming-db");
  const canWrite =
    hasSupabaseConfig() &&
    hasSupabaseServiceRole() &&
    hasCapability(userContext.capabilities, "teaming.manage") &&
    accessState.actionsEnabled;

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Teaming DB access is limited to growth and admin roles"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant teaming permissions in employee profiles to open this module.`}
      />
    );
  }

  return (
    <div className="two-column-grid">
      <SectionCard
        title="Partner intelligence"
        description="The teaming database now reads from Supabase when configured, with a demo fallback while the environment is being wired."
      >
        <div className={`status-banner ${status === "error" ? "status-banner-error" : ""}`}>
          <strong>Data source:</strong> {source === "supabase" ? "Supabase" : "demo fallback"}
          <span>
            {message ??
              `Rollout ${accessState.rolloutState}. Provisioning ${accessState.provisioningState}.`}
          </span>
        </div>
        <table>
          <thead>
            <tr>
              <th>Partner</th>
              <th>Focus</th>
              <th>Status</th>
              <th>Region</th>
            </tr>
          </thead>
          <tbody>
            {partners.map((partner) => (
              <tr key={partner.id}>
                <td>{partner.name}</td>
                <td>{partner.focusArea ?? "Not set"}</td>
                <td>{partner.socioStatus}</td>
                <td>{partner.region ?? "Not set"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>

      <SectionCard
        title="Add a teaming partner"
        description="This create flow uses a server action and writes to Supabase when service-role credentials are available."
      >
        <form action={createTeamingPartnerAction} className="stack-form">
          <label className="field">
            <span>Partner name</span>
            <input name="name" type="text" placeholder="Northwind Strategies" required />
          </label>
          <label className="field">
            <span>Focus area</span>
            <input name="focusArea" type="text" placeholder="Proposal operations" />
          </label>
          <label className="field">
            <span>Socioeconomic status</span>
            <input name="socioStatus" type="text" placeholder="8(a), WOSB, HUBZone" />
          </label>
          <label className="field">
            <span>Region</span>
            <input name="region" type="text" placeholder="Mid-Atlantic" />
          </label>
          <label className="field">
            <span>Notes</span>
            <textarea
              name="notes"
              rows={4}
              placeholder="Past pursuits, certifications, differentiators, and relationship notes."
            />
          </label>
          <button type="submit" className="button" disabled={!canWrite}>
            {canWrite ? "Save Partner" : "Teaming Manage Role + Supabase Service Role Required"}
          </button>
        </form>
        <ul>
          <li>Reads from `public.teaming_partners` when Supabase is configured</li>
          <li>Writes use the service-role key until employee auth and row-level security are in place</li>
          <li>The same server-action pattern is now reused for pursuits as well</li>
          <li>Next up: partner-to-pursuit relationships, edit flows, and RLS policies</li>
          <li>RBAC currently resolves you as {roleLabels[userContext.role]}</li>
        </ul>
      </SectionCard>

      <SectionCard
        title="Active pursuits"
        description="This extends Teaming DB beyond partner records into opportunity tracking, with the same Supabase-first fallback behavior."
      >
        <table>
          <thead>
            <tr>
              <th>Pursuit</th>
              <th>Customer</th>
              <th>Stage</th>
              <th>Due date</th>
            </tr>
          </thead>
          <tbody>
            {pursuits.map((pursuit) => (
              <tr key={pursuit.id}>
                <td>{pursuit.title}</td>
                <td>{pursuit.customerName ?? "Not set"}</td>
                <td>{pursuit.stage}</td>
                <td>{pursuit.dueDate ?? "Not set"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>

      <SectionCard
        title="Add a pursuit"
        description="Use this to capture a real opportunity record that can later be linked to one or more teaming partners."
      >
        <form action={createTeamingPursuitAction} className="stack-form">
          <label className="field">
            <span>Pursuit title</span>
            <input name="title" type="text" placeholder="FAA Cloud Engineering Support" required />
          </label>
          <label className="field">
            <span>Customer</span>
            <input name="customerName" type="text" placeholder="Federal Aviation Administration" />
          </label>
          <label className="field">
            <span>Stage</span>
            <input name="stage" type="text" placeholder="Pipeline, capture, proposal development" />
          </label>
          <label className="field">
            <span>Due date</span>
            <input name="dueDate" type="date" />
          </label>
          <button type="submit" className="button" disabled={!canWrite}>
            {canWrite ? "Save Pursuit" : "Teaming Manage Role + Supabase Service Role Required"}
          </button>
        </form>
        <ul>
          <li>Pursuits persist to `public.teaming_pursuits`</li>
          <li>The next schema-backed enhancement is linking pursuits to partners through `teaming_pursuit_partners`</li>
          <li>This gives the portal a reusable pattern for pipeline-style operational modules</li>
        </ul>
      </SectionCard>
    </div>
  );
}
