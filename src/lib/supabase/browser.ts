import { createBrowserClient } from "@supabase/ssr";

import { env } from "@/config/env";

export function createSupabaseBrowserClient() {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error("Supabase browser client is not configured.");
  }

  return createBrowserClient(url, key);
}

