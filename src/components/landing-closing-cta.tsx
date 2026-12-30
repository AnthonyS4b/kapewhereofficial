"use client";

import Link from "next/link";
import { Bookmark, Compass, Plus } from "lucide-react";
import { useAuthSession } from "@/lib/auth-client";

export default function LandingClosingCta() {
  const auth = useAuthSession();
  const signedIn = Boolean(auth.user);

  return (
    <div className="min-w-0">
      <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-caramel-ink dark:text-amber-400">
        Community-verified map
      </p>
      <h2 className="mt-2 font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-4xl">
        Keep your neighborhood cafe map accurate
      </h2>
      <p className="mt-3 max-w-[48ch] text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
        {signedIn
          ? "Check your saved shortlist and submission status in My Account, or submit updated hours, seating, or vibe notes for review."
          : "Browse freely as a guest, or sign in with Google to save favorites across devices and submit hours, seating, or vibe updates for review."}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {signedIn ? (
          <Link
            href="/me"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
          >
            <Bookmark className="size-4 text-amber-300 dark:text-[#14100d]" />
            My Account
          </Link>
        ) : (
          <Link
            href="/explore"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
          >
            <Compass className="size-4 text-amber-300 dark:text-[#14100d]" />
            Launch live map
          </Link>
        )}

        <Link
          href="/suggest"
          className="inline-flex h-11 items-center gap-2 rounded-lg border border-espresso/20 bg-white px-5 text-sm font-semibold text-espresso transition hover:border-espresso/40 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
        >
          <Plus className="size-4 text-caramel dark:text-amber-400" />
          Suggest a cafe
        </Link>

        {signedIn && (
          <Link
            href="/explore"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-espresso/20 bg-white px-5 text-sm font-semibold text-espresso transition hover:border-espresso/40 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
          >
            <Compass className="size-4 text-caramel dark:text-amber-400" />
            Launch live map
          </Link>
        )}
      </div>
    </div>
  );
}
