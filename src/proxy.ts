import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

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

function denyAdminRequest(request: NextRequest, isAdminApi: boolean): NextResponse {
  if (isAdminApi) {
    return NextResponse.json(
      { error: "Not found." },
      {
        status: 404,
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow, noarchive",
        },
      },
    );
  }

  // Rewrite to an unmatched internal path so Next.js serves the standard public 404 page
  // with HTTP 404 and zero admin markup or JS bundles leaked.
  const rewrite = NextResponse.rewrite(new URL("/__not-found__", request.url));
  rewrite.headers.set("Cache-Control", "no-store");
  rewrite.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return rewrite;
}

/**
 * Next.js 16 request proxy that:
 * 1. Refreshes Supabase SSR auth cookies when a session cookie is present.
 * 2. Enforces an early edge/server developer-only RBAC gate on `/admin*` and
 *    `/api/admin*` before any PPR shell streams (backed by defense-in-depth
 *    checks in every Server Component and Route Handler).
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const isAdminApi =
    pathname === "/api/admin" || pathname.startsWith("/api/admin/");
  const isAdminRoute = isAdminPage || isAdminApi;

  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return isAdminRoute ? denyAdminRequest(request, isAdminApi) : response;
  }

  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  if (!hasSupabaseCookie) {
    return isAdminRoute ? denyAdminRequest(request, isAdminApi) : response;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (isAdminRoute) {
    if (authError || !user) {
      return denyAdminRequest(request, isAdminApi);
    }

    if (!passesDeveloperAllowlist(user.id, user.email ?? null)) {
      return denyAdminRequest(request, isAdminApi);
    }

    let role: string | null = null;
    let accountStatus = "active";

    const { data: profile, error: profileErr } = await supabase
      .from("profiles")
      .select("role, account_status")
      .eq("id", user.id)
      .maybeSingle();

    if (profileErr && profileErr.message?.includes("account_status")) {
      const { data: fallback } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      role = fallback?.role ?? null;
    } else if (profile) {
      role = profile.role;
      accountStatus = profile.account_status ?? "active";
    }

    if (role !== "admin" || accountStatus !== "active") {
      return denyAdminRequest(request, isAdminApi);
    }

    response.headers.set("Cache-Control", "no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|maplibre|images|favicon.ico|sw\\.js|manifest\\.webmanifest|offline|api/directions|api/geocode|api/nearby-cafes|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
