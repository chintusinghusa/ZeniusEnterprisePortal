import type { ReactNode } from "react";

import { FeatureSubnav } from "@/components/feature-subnav";
import { getRecruitingSubnavigation } from "@/features/recruiting/navigation";
import { getPortalUserContext } from "@/features/rbac/server";

export default async function RecruitingLayout({
  children
}: {
  children: ReactNode;
}) {
  const userContext = await getPortalUserContext();
  const items = getRecruitingSubnavigation(userContext);

  return (
    <div className="feature-section-stack">
      <FeatureSubnav items={items} />
      {children}
    </div>
  );
}
