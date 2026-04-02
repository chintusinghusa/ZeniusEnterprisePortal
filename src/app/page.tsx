import Link from "next/link";
import type { Route } from "next";

import { featureRegistry } from "@/features/registry";

export default function HomePage() {
  return (
    <main className="landing">
      <section className="panel landing-hero">
        <div>
          <p className="eyebrow">Enterprise Foundation</p>
          <h1>Zenius employees need one portal, not a dozen disconnected tools.</h1>
        </div>
        <p>
          This starter platform is built for Microsoft SSO, Microsoft 365 workflows, Supabase-backed data,
          and modular business capabilities that can evolve without rebuilding the app each time.
        </p>
        <div className="landing-actions">
          <Link href="/portal" className="button">
            Open Portal
          </Link>
          <Link href="/login" className="button-secondary">
            Configure Microsoft Sign-In
          </Link>
        </div>
      </section>

      <section className="feature-grid">
        {featureRegistry.map((feature) => (
          <article key={feature.slug} className="panel feature-card">
            <span className="feature-kind">{feature.kind}</span>
            <h2>{feature.name}</h2>
            <p>{feature.description}</p>
            <p>
              <strong>Status:</strong> {feature.status}
            </p>
            <p>
              <strong>Depends on:</strong> {feature.dependsOn.length > 0 ? feature.dependsOn.join(", ") : "None"}
            </p>
              <Link href={feature.route as Route} className="button-secondary">
                Explore
              </Link>
          </article>
        ))}
      </section>
    </main>
  );
}
