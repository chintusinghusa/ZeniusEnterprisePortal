import type { ReactNode } from "react";

import { FeatureSubnav } from "@/components/feature-subnav";
import { RecruitingSessionBanner } from "@/components/recruiting-session-banner";
import { hasMicrosoftAuthConfig } from "@/config/env";
import { getRecruitingSubnavigation } from "@/features/recruiting/navigation";
import { getPortalUserContext } from "@/features/rbac/server";

export default async function RecruitingLayout({
  children
}: {
  children: ReactNode;
}) {
  const userContext = await getPortalUserContext();
  const items = getRecruitingSubnavigation(userContext);
  const sessionMode = !hasMicrosoftAuthConfig()
    ? "development"
    : userContext.email
      ? "authenticated"
      : "reauth_required";

  return (
    <div className="feature-section-stack">
      <FeatureSubnav items={items} />
      <RecruitingSessionBanner mode={sessionMode} />
      {children}
    </div>
  );
}
