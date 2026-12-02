import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/auth";
import { getServerClient } from "@/lib/supabase/server";

/**
 * Handles the Google OAuth 2.0 PKCE code exchange via Supabase SSR cookies.
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const oauthError = requestUrl.searchParams.get("error");
  const nextPath = safeNextPath(requestUrl.searchParams.get("next"));

  if (oauthError || !code) {
    const errorUrl = new URL("/auth/signin", requestUrl.origin);
    errorUrl.searchParams.set("error", "oauth");
    if (nextPath !== "/") errorUrl.searchParams.set("next", nextPath);
    return NextResponse.redirect(errorUrl);
  }

  const supabase = await getServerClient();
  if (!supabase) {
    const configUrl = new URL("/auth/signin", requestUrl.origin);
    configUrl.searchParams.set("error", "config");
    return NextResponse.redirect(configUrl);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const errorUrl = new URL("/auth/signin", requestUrl.origin);
    errorUrl.searchParams.set("error", "oauth");
    if (nextPath !== "/") errorUrl.searchParams.set("next", nextPath);
    return NextResponse.redirect(errorUrl);
  }

  const redirectTarget = new URL(nextPath, requestUrl.origin);
  if (redirectTarget.origin !== requestUrl.origin) {
    return NextResponse.redirect(new URL("/", requestUrl.origin));
  }

  return NextResponse.redirect(redirectTarget);
}
