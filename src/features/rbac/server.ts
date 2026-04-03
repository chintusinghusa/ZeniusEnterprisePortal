import { env, hasMicrosoftAuthConfig } from "@/config/env";
import { auth } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { getCapabilitiesForRole } from "./permissions";
import type { PortalRole, PortalUserContext } from "./types";

type EmployeeRoleRow = {
  full_name: string | null;
  email: string;
  role: PortalRole;
};

function getDevelopmentRole(): PortalRole {
  return env.DEV_PORTAL_ROLE ?? "employee";
}

export async function getPortalUserContext(): Promise<PortalUserContext> {
  const fallbackRole = getDevelopmentRole();

  // In local development we should not invoke Auth.js unless the Microsoft
  // provider and signing secret are actually configured.
  if (!hasMicrosoftAuthConfig()) {
    return {
      displayName: "Local User",
      email: null,
      role: fallbackRole,
      capabilities: getCapabilitiesForRole(fallbackRole),
      source: "development"
    };
  }

  const session = await auth();

  if (!session?.user?.email) {
    return {
      displayName: "Local User",
      email: null,
      role: fallbackRole,
      capabilities: getCapabilitiesForRole(fallbackRole),
      source: "development"
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("employee_profiles")
      .select("full_name, email, role")
      .eq("email", session.user.email)
      .maybeSingle();

    if (data) {
      const row = data as EmployeeRoleRow;

      return {
        displayName: row.full_name ?? session.user.name ?? row.email,
        email: row.email,
        role: row.role,
        capabilities: getCapabilitiesForRole(row.role),
        source: "supabase"
      };
    }
  } catch {
    // Fall through to the configured development role.
  }

  return {
    displayName: session.user.name ?? session.user.email ?? "Portal User",
    email: session.user.email,
    role: fallbackRole,
    capabilities: getCapabilitiesForRole(fallbackRole),
    source: "session"
  };
}
