import Link from "next/link";
import type { Route } from "next";

type RecruitingSessionBannerProps = {
  mode: "development" | "authenticated" | "reauth_required";
};

export function RecruitingSessionBanner({ mode }: RecruitingSessionBannerProps) {
  if (mode === "development") {
    return (
      <div className="status-banner">
        <strong>Session mode:</strong> Local development fallback is active.
        <span>ATS drafts save in the browser and your local role is being used instead of Microsoft sign-in.</span>
      </div>
    );
  }

  if (mode === "reauth_required") {
    return (
      <div className="status-banner status-banner-error">
        <strong>Session mode:</strong> Sign-in is required to continue ATS work.
        <span>
          Your ATS drafts stay in the browser.{" "}
          <Link href={"/login" as Route} className="table-link">
            Return to login
          </Link>{" "}
          when you are ready to restore the authenticated session.
        </span>
      </div>
    );
  }

  return (
    <div className="status-banner">
      <strong>Session mode:</strong> Authenticated session active.
      <span>ATS drafts are preserved locally, and server submissions continue to use your signed-in context.</span>
    </div>
  );
}
