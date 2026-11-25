import { createClient } from "@supabase/supabase-js";

/**
 * Server-side client for public reads. Uses the anon key so row-level
 * security is exercised exactly as it will be for signed-out visitors.
 * Returns null when Supabase is not configured so the app can use seed data.
 */
export function getPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return null;

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
