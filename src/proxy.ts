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

function copyResponseCookies(source: NextResponse, target: NextResponse) {
  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie);
  }
}

function denyAdminRequest(
  request: NextRequest,
  isAdminApi: boolean,
  sourceResponse?: NextResponse,
): NextResponse {
  if (isAdminApi) {
    const denied = NextResponse.json(
      { error: "Not found." },
      {
        status: 404,
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow, noarchive",
        },
      },
    );
    if (sourceResponse) copyResponseCookies(sourceResponse, denied);
    return denied;
  }

  // Rewrite to an unmatched internal path so Next.js serves the standard public 404 page
  // with HTTP 404 and zero admin markup or JS bundles leaked.
  const rewrite = NextResponse.rewrite(new URL("/__not-found__", request.url));
  rewrite.headers.set("Cache-Control", "no-store");
  rewrite.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (sourceResponse) copyResponseCookies(sourceResponse, rewrite);
  return rewrite;
}

/**
 * Next.js 16 request proxy that:
 * 1. Refreshes Supabase SSR auth cookies when a session cookie is present.
 * 2. Enforces an early edge/server developer-only RBAC gate on `/admin*` and
 *    `/api/admin*` before any PPR shell streams (backed by defense-in-depth
 *    checks in every Server Component and Route Handler).
 */
function isAllowedMutationOrigin(request: NextRequest): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return false;
  }

  const origin = request.headers.get("origin");
  if (origin) {
    const allowedOrigins = new Set<string>([request.nextUrl.origin]);
    const host =
      request.headers.get("x-forwarded-host") || request.headers.get("host");
    const proto =
      request.headers.get("x-forwarded-proto") ||
      request.nextUrl.protocol.replace(/:$/, "");
    if (host) {
      allowedOrigins.add(`${proto}://${host}`);
    }
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    if (siteUrl) {
      try {
        allowedOrigins.add(new URL(siteUrl).origin);
      } catch {
        // ignore invalid env URL
      }
    }
    if (!allowedOrigins.has(origin)) {
      return false;
    }
  }

  return true;
}

function isMutatingMethod(method: string): boolean {
  const upper = method.toUpperCase();
  return (
    upper === "POST" ||
    upper === "PUT" ||
    upper === "PATCH" ||
    upper === "DELETE"
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const isAdminApi =
    pathname === "/api/admin" || pathname.startsWith("/api/admin/");
  const isAdminRoute = isAdminPage || isAdminApi;
  const isCookieProtectedMutation =
    isMutatingMethod(request.method) &&
    (isAdminApi ||
      pathname === "/api/suggestions" ||
      pathname === "/api/reports");

  if (isCookieProtectedMutation) {
    if (!isAllowedMutationOrigin(request)) {
      return NextResponse.json(
        { error: "Cross-origin request rejected." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }

    // Require explicit application/json Content-Type on JSON endpoints to block
    // CORS simple-request CSRF (text/plain, form-urlencoded). Multipart photo
    // upload route explicitly uses multipart/form-data.
    const isPhotoUpload = /^\/api\/admin\/cafes\/[^/]+\/photos$/.test(pathname);
    if (
      !isPhotoUpload &&
      request.method.toUpperCase() !== "DELETE"
    ) {
      const contentType = (request.headers.get("content-type") || "").toLowerCase();
      if (!contentType.includes("application/json")) {
        return NextResponse.json(
          { error: "Unsupported content type." },
          { status: 415, headers: { "Cache-Control": "no-store" } },
        );
      }
    }
  }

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
      return denyAdminRequest(request, isAdminApi, response);
    }

    if (!passesDeveloperAllowlist(user.id, user.email ?? null)) {
      return denyAdminRequest(request, isAdminApi, response);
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
      return denyAdminRequest(request, isAdminApi, response);
    }

    response.headers.set("Cache-Control", "no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|maplibre|images|favicon.ico|sw\\.js|manifest\\.webmanifest|offline|api/cafe-photos/upload|api/geocode|api/nearby-cafes|api/nearby-landmarks|api/weather|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
