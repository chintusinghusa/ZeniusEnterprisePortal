import { MetricCard, SectionCard } from "@/components/cards";
import { connectorRegistry, featureRegistry, getPlatformOverviewStats } from "@/features/registry";

export default function PortalOverviewPage() {
  const overview = getPlatformOverviewStats();

  return (
    <div>
      <section className="metrics-grid">
        <MetricCard
          label="Platform features"
          value={String(overview.totalFeatures)}
          detail="Registry-defined modules, integrations, and platform surfaces."
        />
        <MetricCard label="Authentication" value="Microsoft" detail="Entra ID ready through Auth.js." />
        <MetricCard label="Persistence" value="Supabase" detail="Postgres-backed core tables and future row-level security." />
        <MetricCard
          label="Connectors"
          value={String(overview.connectors)}
          detail="Typed enterprise connector definitions available to features."
        />
        <MetricCard
          label="Healthy features"
          value={String(overview.healthyFeatures)}
          detail="Features currently marked healthy in the platform registry."
        />
        <MetricCard label="Deployment" value="Vercel" detail="Configured for App Router hosting and previews." />
      </section>

      <section className="two-column-grid">
        <SectionCard
          title="What this foundation solves"
          description="The platform now treats features and connectors as first-class contracts instead of scattered app wiring."
        >
          <ul>
            <li>Registry-driven navigation, discoverability, and lifecycle metadata</li>
            <li>Shared authentication and authorization boundary across every feature</li>
            <li>Connector-aware design for Microsoft 365, recruiting boards, GitHub, and future enterprise systems</li>
            <li>Supabase as the common data platform for app-owned workflows and operational control planes</li>
          </ul>
        </SectionCard>

        <SectionCard
          title="Current feature inventory"
          description="Each feature declares routing, required capabilities, dependencies, navigation, and operational state in one place."
        >
          <ul>
            {featureRegistry.map((feature) => (
              <li key={feature.slug}>
                {feature.name}: {feature.description} ({feature.kind}, {feature.status}, {feature.operations.provisioningState})
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard
          title="Connector boundary"
          description="Connectors are platform primitives that features can depend on without embedding provider-specific contracts in module code."
        >
          <ul>
            {connectorRegistry.map((connector) => (
              <li key={connector.key}>
                {connector.name}: {connector.authModel} with {connector.syncModes.join(", ")} sync modes
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard
          title="Scaffold path"
          description="New major features should be added through one platform path rather than scattered app edits."
        >
          <ul>
            <li>Add a registry definition with route, capabilities, and dependencies</li>
            <li>Add the feature route and feature-local types, data, and actions</li>
            <li>Attach shared enterprise connectors only when the feature needs them</li>
            <li>Let the shell, overview, and API derive the rest from the registry</li>
          </ul>
        </SectionCard>
      </section>
    </div>
  );
}
