import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import DitherBackground from "@/components/dither-background";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { safeNextPath } from "@/lib/auth";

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
    step: "01",
    title: "Sync saved cafes everywhere",
    body: "Keep your bookmarked coffee spots across desktop and mobile automatically.",
  },
  {
    step: "02",
    title: "Track your suggestions",
    body: "Follow review progress whenever you add a cafe or report updated hours.",
  },
  {
    step: "03",
    title: "Ready for reviews & photos",
    body: "Unlock cafe photo uploads and reviews without creating passwords.",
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
  return (
    <SignInShell
      nextPath={safeNextPath(params.next)}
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
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso/65 transition hover:text-espresso"
        >
          <ArrowLeft className="size-3.5" />
          Back to browsing
        </Link>

        <div className="mt-4 rounded-2xl border border-espresso/10 bg-white p-6 shadow-sm sm:p-7">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
            KapeWhere account
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-espresso">
            Sign in with Google
          </h1>
          <p className="mt-2 text-sm leading-6 text-espresso/65">
            Browsing cafes and routes never requires an account. Sign in to
            sync saved spots and track your cafe edits.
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
            <p className="mt-2.5 text-center text-[11px] leading-4 text-espresso/60">
              By signing in, you agree to our{" "}
              <Link
                href="/terms"
                className="font-medium text-caramel-ink underline-offset-2 hover:underline"
              >
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link
                href="/privacy"
                className="font-medium text-caramel-ink underline-offset-2 hover:underline"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </div>

          <ul className="mt-6 space-y-3 border-t border-espresso/10 pt-5">
            {BENEFITS.map((item) => (
              <li key={item.title} className="flex items-start gap-3">
                <span className="mt-0.5 font-mono text-[11px] font-bold text-caramel">
                  {item.step}
                </span>
                <div>
                  <p className="text-xs font-semibold text-espresso">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-4 text-espresso/60">
                    {item.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
