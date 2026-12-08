import "server-only";

import { revalidatePath, revalidateTag } from "next/cache";
import { notFound } from "next/navigation";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { extractAuthUser } from "@/lib/auth";
import { getAdminClient } from "@/lib/supabase/admin";
import { getServerClient } from "@/lib/supabase/server";

export interface AdminActor {
  id: string;
  email: string | null;
  name: string;
  avatarUrl: string | null;
  role: "admin";
}

function parseCsvEnv(raw: string | undefined): Set<string> | null {
  if (!raw || !raw.trim()) return null;
  const values = raw
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return values.length > 0 ? new Set(values) : null;
}

function passesDeveloperAllowlist(userId: string, email: string | null): boolean {
  const allowedIds = parseCsvEnv(process.env.ADMIN_USER_IDS);
  if (allowedIds && !allowedIds.has(userId.toLowerCase())) {
    return false;
  }

  const allowedEmails = parseCsvEnv(process.env.ADMIN_EMAILS);
  if (allowedEmails) {
    if (!email || !allowedEmails.has(email.toLowerCase())) {
      return false;
    }
  }

  return true;
}

/**
 * Verifies the current request belongs to an active developer/admin user via:
 * 1. Server-validated Supabase Auth JWT (`auth.getUser()`)
 * 2. Database `public.profiles` role === 'admin' & account_status !== 'suspended'
 * 3. Optional env allowlists (`ADMIN_EMAILS`, `ADMIN_USER_IDS`)
 */
export async function getAdminActor(): Promise<{
  actor: AdminActor;
  adminClient: SupabaseClient;
} | null> {
  const authClient = await getServerClient();
  const adminClient = getAdminClient();
  if (!authClient || !adminClient) return null;

  const {
    data: { user },
    error: authError,
  } = await authClient.auth.getUser();

  if (authError || !user) return null;

  const summary = extractAuthUser(user);
  if (!summary) return null;

  if (!passesDeveloperAllowlist(user.id, summary.email)) {
    return null;
  }

  // Query profile with service role so RLS never interferes, while strictly verifying role & status.
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("id, role, display_name, avatar_url, account_status")
    .eq("id", user.id)
    .maybeSingle();

  let role: string | null = null;
  let accountStatus = "active";
  let displayName = summary.name;
  let avatarUrl = summary.avatarUrl;

  if (profileError && profileError.message?.includes("account_status")) {
    // Fallback when migration 0005 hasn't been applied yet.
    const { data: fallbackProfile } = await adminClient
      .from("profiles")
      .select("id, role, display_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle();
    role = fallbackProfile?.role ?? null;
    displayName = fallbackProfile?.display_name || summary.name;
    avatarUrl = fallbackProfile?.avatar_url || summary.avatarUrl;
  } else if (profile) {
    role = profile.role;
    accountStatus = profile.account_status ?? "active";
    displayName = profile.display_name || summary.name;
    avatarUrl = profile.avatar_url || summary.avatarUrl;
  }

  if (role !== "admin" || accountStatus !== "active") {
    return null;
  }

  return {
    actor: {
      id: user.id,
      email: summary.email,
      name: displayName,
      avatarUrl,
      role: "admin",
    },
    adminClient,
  };
}

/**
 * Protects all `/admin` Server Components. Returns 404 to non-admins so the
 * dashboard remains completely hidden from regular users.
 */
export async function requireAdminOrNotFound(): Promise<{
  actor: AdminActor;
  adminClient: SupabaseClient;
}> {
  const session = await getAdminActor();
  if (!session) {
    notFound();
  }
  return session;
}

/**
 * Protects all `/api/admin/*` Route Handlers. Returns 404 to unauthorized callers
 * so private admin endpoints are not discoverable.
 */
export async function requireAdminApi(): Promise<
  | { ok: true; actor: AdminActor; adminClient: SupabaseClient }
  | { ok: false; response: NextResponse }
> {
  const session = await getAdminActor();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Not found." },
        {
          status: 404,
          headers: {
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow, noarchive",
          },
        },
      ),
    };
  }
  return { ok: true, ...session };
}

export async function writeAuditLog(params: {
  adminClient: SupabaseClient;
  actorId: string;
  action: string;
  entity: string;
  entityId?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}): Promise<void> {
  try {
    const { error } = await params.adminClient.from("audit_log").insert({
      actor_id: params.actorId,
      action: params.action,
      entity: params.entity,
      entity_id: params.entityId ?? null,
      before: params.before ?? null,
      after: params.after ?? null,
    });
    if (error) {
      console.error("Failed to record admin audit log entry", error);
    }
  } catch (err) {
    console.error("Failed to record admin audit log entry", err);
  }
}

export function revalidateCafeCatalog(slug?: string | null) {
  revalidateTag("cafes", { expire: 0 });
  revalidatePath("/");
  revalidatePath("/cafes");
  revalidatePath("/explore");
  revalidatePath("/sitemap.xml");
  if (slug) {
    revalidatePath(`/cafes/${slug}`);
  }
}
