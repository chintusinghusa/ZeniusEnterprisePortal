import { z } from "zod";

const envSchema = z.object({
  NEXTAUTH_URL: z.string().url().optional(),
  NEXTAUTH_SECRET: z.string().min(16).optional(),
  AUTH_MICROSOFT_ENTRA_ID_ID: z.string().min(1).optional(),
  AUTH_MICROSOFT_ENTRA_ID_SECRET: z.string().min(1).optional(),
  AUTH_MICROSOFT_ENTRA_ID_TENANT_ID: z.string().min(1).optional(),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  VERCEL_TOKEN: z.string().min(1).optional(),
  VERCEL_PROJECT_ID: z.string().min(1).optional(),
  VERCEL_TEAM_ID: z.string().min(1).optional(),
  GITHUB_TOKEN: z.string().min(1).optional(),
  GITHUB_REPOSITORY: z.string().min(1).optional(),
  LINKEDIN_CLIENT_ID: z.string().min(1).optional(),
  LINKEDIN_CLIENT_SECRET: z.string().min(1).optional(),
  LINKEDIN_ORGANIZATION_ID: z.string().min(1).optional(),
  DICE_CLIENT_ID: z.string().min(1).optional(),
  DICE_CLIENT_SECRET: z.string().min(1).optional(),
  DICE_RECRUITER_ID: z.string().min(1).optional(),
  DEV_PORTAL_ROLE: z
    .enum(["employee", "recruiter", "recruiting_manager", "growth_manager", "platform_admin"])
    .optional()
});

const parsed = envSchema.safeParse(process.env);

export const env = parsed.success ? parsed.data : {};

export const envWarnings = parsed.success
  ? []
  : parsed.error.issues.map((issue) => issue.path.join("."));

export function hasMicrosoftAuthConfig() {
  return Boolean(
    env.AUTH_MICROSOFT_ENTRA_ID_ID &&
      env.AUTH_MICROSOFT_ENTRA_ID_SECRET &&
      env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID &&
      env.NEXTAUTH_SECRET
  );
}

export function hasSupabaseConfig() {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY);
}

export function hasSupabaseServiceRole() {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
}
