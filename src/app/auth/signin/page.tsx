import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, BookmarkCheck, Camera, History } from "lucide-react";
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
    icon: BookmarkCheck,
    title: "Sync saved cafes everywhere",
    body: "Keep your bookmarked coffee spots across desktop and mobile automatically.",
  },
  {
    icon: History,
    title: "Track your suggestions",
    body: "Follow review progress whenever you add a cafe or report updated hours.",
  },
  {
    icon: Camera,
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
          </div>

          <ul className="mt-6 space-y-3 border-t border-espresso/10 pt-5">
            {BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-stone-100 text-caramel">
                    <Icon className="size-4" />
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
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
