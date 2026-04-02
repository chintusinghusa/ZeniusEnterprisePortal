import { AccessDenied } from "@/components/access-denied";
import { SectionCard } from "@/components/cards";
import { getFeatureGovernanceState } from "@/features/platform/governance";
import { roleLabels } from "@/features/rbac/permissions";
import { getPortalUserContext } from "@/features/rbac/server";
import { getMicrosoftGraphSummary } from "@/lib/microsoft-graph";

export default async function EmailCalendarPage() {
  const userContext = await getPortalUserContext();
  const accessState = await getFeatureGovernanceState(userContext, "email-calendar");

  if (!accessState.routeAllowed) {
    return (
      <AccessDenied
        title="Email and calendar access is limited by employee permissions"
        description={`Your current role is ${roleLabels[userContext.role]}. Grant Microsoft collaboration access in employee profiles to open this feature.`}
      />
    );
  }

  const summary = getMicrosoftGraphSummary();

  return (
    <div className="two-column-grid">
      <SectionCard
        title="Microsoft 365 access"
        description="This module is where employee-specific inbox and calendar experiences will live."
      >
        <ul>
          <li>Mail integration enabled in architecture: {summary.mailEnabled ? "yes" : "not yet"}</li>
          <li>Calendar integration enabled in architecture: {summary.calendarEnabled ? "yes" : "not yet"}</li>
          <li>Runtime rollout: {accessState.rolloutState}</li>
          <li>Provisioning state: {accessState.provisioningState}</li>
        </ul>
      </SectionCard>
      <SectionCard
        title="Next implementation steps"
        description="These are the first production tasks once Entra and Graph consent are in place."
      >
        <ul>
          {summary.nextSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ul>
      </SectionCard>
    </div>
  );
}
