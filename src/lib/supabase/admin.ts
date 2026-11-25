import { createClient } from "@supabase/supabase-js";

/**
 * Server-only client. Never import this into a client component.
 * Returns null when Supabase is not configured so the app can run in demo mode.
 */
export function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) return null;

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
