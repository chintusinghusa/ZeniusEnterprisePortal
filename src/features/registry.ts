import type { PortalCapability } from "@/features/rbac/types";
import type {
  ConnectorDefinition,
  FeatureNavigationItem,
  PlatformFeatureDefinition
} from "@/types/feature";

export const connectorRegistry: ConnectorDefinition[] = [
  {
    key: "microsoft-entra-id",
    name: "Microsoft Entra ID",
    description: "Employee identity, SSO, and delegated application access.",
    authModel: "oauth_delegated",
    syncModes: ["read"],
    status: "pilot",
    health: "healthy",
    owningFeatureIds: ["email-calendar"]
  },
  {
    key: "microsoft-graph",
    name: "Microsoft Graph",
    description: "Inbox, calendar, collaboration, and user graph surface area.",
    authModel: "oauth_delegated",
    syncModes: ["read", "write"],
    status: "pilot",
    health: "planned",
    owningFeatureIds: ["email-calendar", "recruiting-ats"]
  },
  {
    key: "supabase-core",
    name: "Supabase",
    description: "App-owned persistence, auth-adjacent profile data, and operational storage.",
    authModel: "service_role",
    syncModes: ["read", "write", "scheduled"],
    status: "active",
    health: "healthy",
    owningFeatureIds: ["teaming-db", "recruiting-ats", "integration-hub"]
  },
  {
    key: "github",
    name: "GitHub",
    description: "Repository workflow, automation hooks, and development governance.",
    authModel: "api_key",
    syncModes: ["read", "write", "webhook"],
    status: "planned",
    health: "planned",
    owningFeatureIds: ["integration-hub"]
  },
  {
    key: "crm-erp-adapters",
    name: "CRM / ERP Adapters",
    description: "Future operational adapters for sales, finance, and delivery systems.",
    authModel: "api_key",
    syncModes: ["read", "write", "scheduled"],
    status: "planned",
    health: "planned",
    owningFeatureIds: ["teaming-db", "integration-hub"]
  },
  {
    key: "job-board-network",
    name: "Job Board Network",
    description: "Dice, LinkedIn, and future recruiting board publishing and intake connectors.",
    authModel: "api_key",
    syncModes: ["read", "write", "scheduled", "webhook"],
    status: "planned",
    health: "planned",
    owningFeatureIds: ["recruiting-ats", "integration-hub"]
  },
  {
    key: "hris-adapters",
    name: "HRIS Adapters",
    description: "Future connectors for employee lifecycle and downstream hiring systems.",
    authModel: "api_key",
    syncModes: ["read", "write", "scheduled"],
    status: "planned",
    health: "planned",
    owningFeatureIds: ["recruiting-ats", "integration-hub"]
  }
];

export const featureRegistry: PlatformFeatureDefinition[] = [
  {
    id: "portal-overview",
    slug: "portal-overview",
    name: "Overview",
    description: "Landing workspace for discoverability, platform status, and employee-facing entry points.",
    owner: "Platform Engineering",
    status: "active",
    kind: "platform",
    route: "/portal",
    highlights: [
      "Centralize discoverability across enterprise modules",
      "Surface platform health and provisioning state",
      "Provide one starting point for employees"
    ],
    requiredCapabilities: ["portal.view"],
    dependsOn: ["supabase-core"],
    navigation: {
      showInNav: true,
      label: "Overview",
      icon: "layout-grid",
      order: 0
    },
    operations: {
      health: "healthy",
      provisioningState: "ready"
    }
  },
  {
    id: "email-calendar",
    slug: "email-calendar",
    name: "Email & Calendar",
    description: "Unified access to Microsoft 365 inbox and schedule workflows.",
    owner: "IT Operations",
    status: "pilot",
    kind: "integration",
    route: "/portal/email-calendar",
    highlights: [
      "Read inbox summaries",
      "Surface calendar agenda",
      "Extend to approvals and notifications"
    ],
    requiredCapabilities: ["email_calendar.view"],
    dependsOn: ["microsoft-entra-id", "microsoft-graph"],
    navigation: {
      showInNav: true,
      label: "Email & Calendar",
      icon: "calendar-days",
      order: 10
    },
    operations: {
      health: "planned",
      provisioningState: "setup_required"
    }
  },
  {
    id: "teaming-db",
    slug: "teaming-db",
    name: "Teaming DB",
    description: "Central workspace for teaming intelligence, partner history, and pursuit alignment.",
    owner: "Growth Operations",
    status: "active",
    kind: "module",
    route: "/portal/teaming-db",
    highlights: [
      "Track partners and subcontractors",
      "Search pursuit teaming history",
      "Store certifications and capabilities"
    ],
    requiredCapabilities: ["teaming.view"],
    dependsOn: ["supabase-core", "crm-erp-adapters"],
    navigation: {
      showInNav: true,
      label: "Teaming DB",
      icon: "database",
      order: 20
    },
    operations: {
      health: "healthy",
      provisioningState: "ready"
    }
  },
  {
    id: "recruiting-ats",
    slug: "recruiting-ats",
    name: "Recruiting & ATS",
    description: "Candidate pipeline, requisitions, interview coordination, and hiring analytics.",
    owner: "People Operations",
    status: "active",
    kind: "module",
    route: "/portal/recruiting",
    highlights: [
      "Manage jobs and applicants",
      "Track interview stages",
      "Support recruiter and hiring manager workflows"
    ],
    requiredCapabilities: ["recruiting.view"],
    dependsOn: ["supabase-core", "microsoft-graph", "job-board-network", "hris-adapters"],
    navigation: {
      showInNav: true,
      label: "Recruiting & ATS",
      icon: "users-round",
      order: 30
    },
    subnavigation: [
      {
        label: "Overview",
        href: "/portal/recruiting",
        order: 0,
        requiredCapabilities: ["recruiting.view"]
      },
      {
        label: "Jobs",
        href: "/portal/recruiting/jobs",
        order: 10,
        requiredCapabilities: ["recruiting.view"]
      },
      {
        label: "Candidates",
        href: "/portal/recruiting/candidates",
        order: 20,
        requiredCapabilities: ["recruiting.view"]
      },
      {
        label: "Pipeline",
        href: "/portal/recruiting/pipeline",
        order: 30,
        requiredCapabilities: ["recruiting.view"]
      },
      {
        label: "Boards",
        href: "/portal/recruiting/boards",
        order: 40,
        requiredCapabilities: ["recruiting.view"]
      },
      {
        label: "Submissions",
        href: "/portal/recruiting/submissions",
        order: 50,
        requiredCapabilities: ["recruiting.view"]
      },
      {
        label: "Admin",
        href: "/portal/recruiting/admin",
        order: 60,
        requiredCapabilities: ["recruiting.admin.manage"]
      }
    ],
    settingsKeys: [
      "recruiting.stageDefinitions",
      "recruiting.submissionTemplates",
      "recruiting.redactionPresets",
      "recruiting.defaultBoardProviders",
      "recruiting.savedSearchPresets"
    ],
    operations: {
      health: "healthy",
      provisioningState: "ready"
    }
  },
  {
    id: "integration-hub",
    slug: "integration-hub",
    name: "Integration Hub",
    description: "Control plane for enterprise connectors, sync boundaries, and platform integrations.",
    owner: "Platform Engineering",
    status: "planned",
    kind: "platform",
    route: "/portal/integrations",
    highlights: [
      "Register provider connectors",
      "Govern sync jobs",
      "Centralize audit and observability"
    ],
    requiredCapabilities: ["integrations.view"],
    dependsOn: ["supabase-core", "github", "crm-erp-adapters", "job-board-network", "hris-adapters"],
    navigation: {
      showInNav: true,
      label: "Integrations",
      icon: "plug-zap",
      order: 40
    },
    operations: {
      health: "planned",
      provisioningState: "in_progress"
    }
  },
  {
    id: "admin-console",
    slug: "admin-console",
    name: "Admin Console",
    description: "Platform governance surface for health, settings, integrations, audit trails, and environment readiness.",
    owner: "Platform Engineering",
    status: "pilot",
    kind: "platform",
    route: "/portal/admin",
    highlights: [
      "Review platform and connector health",
      "Manage non-secret operational settings",
      "Control local development environment values safely"
    ],
    requiredCapabilities: ["admin.manage"],
    dependsOn: ["supabase-core", "github"],
    navigation: {
      showInNav: true,
      label: "Admin Console",
      icon: "shield-check",
      order: 50
    },
    operations: {
      health: "planned",
      provisioningState: "in_progress"
    }
  }
];

export function getFeatureBySlug(slug: string) {
  return featureRegistry.find((feature) => feature.slug === slug);
}

export function getFeatureById(id: string) {
  return featureRegistry.find((feature) => feature.id === id);
}

export function getConnectorByKey(key: string) {
  return connectorRegistry.find((connector) => connector.key === key);
}

export function featureRequiresCapabilities(
  feature: PlatformFeatureDefinition,
  capabilities: PortalCapability[]
) {
  return feature.requiredCapabilities.every((capability) => capabilities.includes(capability));
}

export function getVisibleFeatures(capabilities: PortalCapability[]) {
  return featureRegistry.filter((feature) => featureRequiresCapabilities(feature, capabilities));
}

export function getVisibleNavigationItems(
  capabilities: PortalCapability[]
): FeatureNavigationItem[] {
  return featureRegistry
    .filter((feature) => feature.navigation.showInNav)
    .filter((feature) => featureRequiresCapabilities(feature, capabilities))
    .sort((left, right) => left.navigation.order - right.navigation.order)
    .map((feature) => ({
      id: feature.id,
      label: feature.navigation.label,
      href: feature.route,
      icon: feature.navigation.icon,
      requiredCapabilities: feature.requiredCapabilities,
      status: feature.status
    }));
}

export function getPlatformOverviewStats() {
  const modules = featureRegistry.filter((feature) => feature.kind === "module").length;
  const platformFeatures = featureRegistry.filter((feature) => feature.kind === "platform").length;
  const integrations = featureRegistry.filter((feature) => feature.kind === "integration").length;
  const healthyFeatures = featureRegistry.filter(
    (feature) => feature.operations.health === "healthy"
  ).length;

  return {
    totalFeatures: featureRegistry.length,
    modules,
    platformFeatures,
    integrations,
    healthyFeatures,
    connectors: connectorRegistry.length
  };
}

export function getConnectorsForFeature(featureId: string) {
  const dependencyKeys = new Set(getFeatureById(featureId)?.dependsOn ?? []);

  return connectorRegistry.filter(
    (connector) =>
      dependencyKeys.has(connector.key) || connector.owningFeatureIds.includes(featureId)
  );
}
