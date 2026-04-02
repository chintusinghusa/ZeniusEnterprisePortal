# Zenius Enterprise Portal

An extensible internal portal for Zenius employees built around Microsoft authentication, Microsoft 365 access, Supabase persistence, and modular business capabilities.

## Core goals

- Single sign-on with Microsoft Entra ID
- Employee access to email and calendar workflows
- A first-class teaming database
- A first-class recruiting and applicant tracking system
- A modular architecture so new major features can be added without reworking the platform
- Deployment to Vercel
- Persistence of application data in Supabase
- Integration points for enterprise systems and external data providers
- Repository collaboration through GitHub

## Architecture

- `src/app`: Next.js App Router routes and layouts
- `src/features`: typed feature registry for modular portal capabilities
- `src/lib/auth.ts`: Auth.js setup for Microsoft Entra ID
- `src/lib/supabase/*`: Supabase clients for server/browser contexts
- `supabase/migrations`: bootstrap SQL schema for the initial domain tables
- `.github/workflows/ci.yml`: GitHub Actions validation for pull requests and pushes

## Initial modules

### Email & Calendar

- Planned around Microsoft Graph delegated access
- Intended to surface inbox summaries, agenda views, and future approval workflows

### Teaming DB

- Stores partner profiles, capabilities, and pursuit teaming relationships
- Positioned as a searchable internal system of record

### Recruiting & ATS

- Uses a modular ATS layout with dedicated routes for overview, jobs, candidates, pipeline, boards, submissions, and ATS admin
- Supports requisitions, candidate profiles, interview-stage handoffs, board publishing, client submissions, and ATS-specific admin settings
- Includes CSV import/export for jobs and candidates plus export for applications and submissions
- Ready for future HRIS and ATS integrations through the shared connector layer

### Integration Hub

- Shared platform boundary for provider connectors, sync runs, and audit metadata

### Admin Console

- Platform admin control plane for health, settings, integration visibility, and audit activity
- Supports safe local `.env.local` updates for tracked variables without echoing secret values back into the UI
- Uses Supabase for non-secret platform settings and admin audit records
- Includes runtime rollout controls, persisted health snapshots, and connector sync actions

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Create a Microsoft Entra ID application and populate the auth values.
3. Create a Supabase project and populate the URL and keys.
4. Run the SQL migrations in `supabase/migrations/` in order.
5. Install dependencies with `npm install`.
6. Start the app with `npm run dev`.

## Vercel deployment

1. Import this repository into Vercel.
2. Configure the environment variables from `.env.example`.
3. Set the production auth callback URL in Entra ID.
4. Connect the repository so pull requests receive preview deployments.

## Recommended next implementation steps

1. Replace remaining demo ATS/board activity with live provider-backed ingestion.
2. Apply the latest recruiting migration for interview feedback and submission payload metadata.
3. Add background execution for import jobs and board sync retries.
4. Extend Teaming DB to use the same modular route pattern as ATS.
5. Deepen Microsoft Graph inbox/calendar actions and connect live role provisioning from employee profiles.
6. Expand the Vercel adapter to support remote secret rotation from the admin console.
