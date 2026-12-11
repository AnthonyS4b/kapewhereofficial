import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Bookmark, Camera, Clock } from "lucide-react";
import DitherBackground from "@/components/dither-background";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { safeNextPath } from "@/lib/auth";
import { getServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign in with Google to sync saved cafes across devices and track your community contributions on KapeWhere.",
};

interface SignInSearchParams {
  next?: string;
  error?: string;
}

const BENEFITS = [
  {
    icon: Bookmark,
    title: "Sync saved cafes everywhere",
    body: "Keep your bookmarked coffee spots across desktop and mobile automatically.",
  },
  {
    icon: Clock,
    title: "Track your suggestions",
    body: "Follow review progress whenever you add a cafe or report updated hours.",
  },
  {
    icon: Camera,
    title: "Contribute cafe photos & specs",
    body: "Submit verified Wi-Fi speeds, outlets, and interior shots without passwords.",
  },
] as const;

export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<SignInSearchParams>;
}) {
  return (
    <Suspense fallback={<SignInShell nextPath="/" errorCode={null} />}>
      <SignInWithParams searchParams={searchParams} />
    </Suspense>
  );
}

async function SignInWithParams({
  searchParams,
}: {
  searchParams: Promise<SignInSearchParams>;
}) {
  const params = await searchParams;
  const nextPath = safeNextPath(params.next);

  const supabase = await getServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  if (user) {
    redirect(nextPath === "/" ? "/me" : nextPath);
  }

  return (
    <SignInShell
      nextPath={nextPath}
      errorCode={params.error ?? null}
    />
  );
}

function SignInShell({
  nextPath,
  errorCode,
}: {
  nextPath: string;
  errorCode: string | null;
}) {
  const errorText =
    errorCode === "oauth"
      ? "Google sign-in didn't finish or was cancelled. Please try again."
      : errorCode === "config"
        ? "Supabase OAuth environment variables are not configured yet."
        : null;

  return (
    <div className="relative overflow-hidden py-10 sm:py-16">
      <DitherBackground variant="subtle" />
      <div className="relative mx-auto max-w-md px-4">
        <Link
          href={nextPath}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso/65 transition hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
        >
          <ArrowLeft className="size-3.5" />
          Back to browsing
        </Link>

        <div className="mt-4 rounded-xl border border-espresso/18 bg-white p-6 shadow-[5px_5px_0_0_rgba(35,26,18,0.08)] dark:border-white/15 dark:bg-[#1c1612] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] sm:p-7">
          <h1 className="font-display text-3xl font-bold leading-tight text-espresso dark:text-[#f5efe6]">
            Sign in with Google
          </h1>
          <p className="mt-2 text-sm leading-6 text-espresso/65 dark:text-[#b8a998]">
            Browsing cafes and opening hours never requires an account. Sign in
            to sync saved spots and track your cafe edits.
          </p>

          {errorText && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
            >
              {errorText}
            </p>
          )}

          <div className="mt-5">
            <GoogleSignInButton nextPath={nextPath} className="w-full" />
            <p className="mt-2.5 text-center text-[11px] leading-4 text-espresso/60 dark:text-[#b8a998]">
              By signing in, you agree to our{" "}
              <Link
                href="/terms"
                className="font-medium text-caramel-ink underline-offset-2 hover:underline dark:text-amber-400"
              >
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link
                href="/privacy"
                className="font-medium text-caramel-ink underline-offset-2 hover:underline dark:text-amber-400"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </div>

          <ul className="mt-6 space-y-3 border-t border-espresso/10 pt-5 dark:border-white/10">
            {BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-caramel/10 text-caramel-ink dark:bg-amber-400/15 dark:text-amber-400">
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-espresso dark:text-[#f5efe6]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-4 text-espresso/60 dark:text-[#b8a998]">
                      {item.body}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
