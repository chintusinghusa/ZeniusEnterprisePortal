import { envWarnings, hasMicrosoftAuthConfig } from "@/config/env";
import { signInWithMicrosoft } from "@/app/login/actions";

export default function LoginPage() {
  const microsoftConfigured = hasMicrosoftAuthConfig();

  return (
    <main className="landing">
      <section className="panel auth-box">
        <p className="eyebrow">Authentication</p>
        <h1>Microsoft single sign-on</h1>
        <p>
          The portal is wired for Microsoft Entra ID via Auth.js. Add the values from
          <code> .env.example </code>
          to enable the real login flow and secure access to employee-only modules.
        </p>
        <p>
          <strong>Configuration status:</strong>{" "}
          {microsoftConfigured ? "environment looks ready" : "missing or invalid environment variables"}
        </p>
        {microsoftConfigured ? (
          <form action={signInWithMicrosoft}>
            <button type="submit" className="button">
              Continue with Microsoft
            </button>
          </form>
        ) : null}
        <ul>
          <li>Register an Entra ID app with web redirect URI `http://localhost:3000/api/auth/callback/microsoft-entra-id`.</li>
          <li>Grant Microsoft Graph permissions for email and calendar.</li>
          <li>Mirror the same redirect URI in Vercel production settings before launch.</li>
          {envWarnings.length > 0 ? (
            <li>Current environment warnings: {envWarnings.join(", ")}</li>
          ) : null}
        </ul>
      </section>
    </main>
  );
}
