import type { User } from "@supabase/supabase-js";

export interface AuthUserSummary {
  id: string;
  email: string | null;
  name: string;
  avatarUrl: string | null;
}

/**
 * Restricts post-login redirects to safe relative paths inside the app.
 */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/";
  return trimmed;
}

/**
 * Normalizes display fields from Supabase Auth / Google OAuth metadata.
 */
export function extractAuthUser(user: User | null | undefined): AuthUserSummary | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName =
    (typeof meta.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta.name === "string" && meta.name.trim()) ||
    user.email?.split("@")[0] ||
    "Coffee finder";

  const avatarUrl =
    (typeof meta.avatar_url === "string" && meta.avatar_url.trim()) ||
    (typeof meta.picture === "string" && meta.picture.trim()) ||
    null;

  return {
    id: user.id,
    email: user.email ?? null,
    name: fullName,
    avatarUrl,
  };
}
