import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { getPortalUserContext } from "@/features/rbac/server";

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const userContext = await getPortalUserContext();

  return (
    <AppShell
      title="Enterprise operations in one secure workspace"
      description="Launch role-based internal tools, integrate enterprise systems, and centralize the workflows employees rely on every day."
      userContext={userContext}
    >
      {children}
    </AppShell>
  );
}
