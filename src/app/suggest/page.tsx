import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, MapPin, ShieldCheck } from "lucide-react";
import DitherBackground from "@/components/dither-background";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import SuggestionForm from "@/components/suggestion-form";
import { safeNextPath } from "@/lib/auth";
import { getCafeBySlug } from "@/lib/queries";
import { getServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Suggest a cafe",
  description:
    "Sign in with Google to suggest a cafe or update opening hours and details on KapeWhere.",
};

interface SuggestSearchParams {
  spot?: string;
  cafe?: string;
  edit?: string;
  address?: string;
  city?: string;
  facebookUrl?: string;
  lat?: string;
  lng?: string;
}

const HELPFUL_TIPS = [
  "Opening and closing hours, especially past-midnight closes or closed weekdays",
  "Whether wall outlets reach most tables or only a few corners",
  "Wi-Fi speed test (Mbps) or whether the cafe limits laptop stays",
  "A Facebook, Instagram, or Google Maps link so moderators can verify fast",
] as const;

export default function SuggestPage({
  searchParams,
}: {
  searchParams: Promise<SuggestSearchParams>;
}) {
  return (
    <>
      <section className="relative overflow-hidden border-b border-espresso/15 bg-[#f6f1e8]/80 dark:border-white/12 dark:bg-[#191410]/85">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-8 sm:pb-10 sm:pt-12">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-bold leading-[1.06] tracking-[-0.025em] text-espresso dark:text-[#f5efe6] sm:text-5xl">
              Help keep the map accurate
            </h1>
            <p className="mt-2.5 max-w-[54ch] text-sm leading-6 text-espresso/75 dark:text-[#b8a998] sm:text-base sm:leading-7">
              Add a missing neighborhood coffee shop or update hours and outlet
              details on an existing spot. Every submission is reviewed before
              publishing.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-10">
          <div className="min-w-0">
            <Suspense fallback={<SuggestLoadingCard />}>
              <SuggestionFormWithParams searchParams={searchParams} />
            </Suspense>
          </div>

          <aside className="min-w-0 space-y-4 lg:sticky lg:top-20">
            <div className="rounded-xl border border-espresso/15 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612]">
              <div className="flex items-center gap-2 text-sm font-bold text-espresso dark:text-[#f5efe6]">
                <ShieldCheck className="size-4 text-emerald-700 dark:text-emerald-400" />
                What helps moderators most
              </div>
              <p className="mt-1.5 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                You don&apos;t need complete data — even one verified detail
                helps fellow students and remote workers.
              </p>
              <ul className="mt-3.5 space-y-2.5 border-t border-espresso/10 pt-3.5 dark:border-white/10">
                {HELPFUL_TIPS.map((tip) => (
                  <li
                    key={tip}
                    className="flex items-start gap-2 text-xs leading-5 text-espresso/75 dark:text-[#b8a998]"
                  >
                    <Check className="mt-0.5 size-3.5 shrink-0 text-caramel dark:text-amber-400" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-espresso/12 bg-[#f4efe6]/80 p-5 dark:border-white/14 dark:bg-[#191410]">
              <div className="flex items-center gap-2 text-xs font-semibold text-espresso dark:text-[#f5efe6]">
                <MapPin className="size-3.5 text-caramel dark:text-amber-400" />
                Track your submissions
              </div>
              <p className="mt-1 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                Check approval status and moderator notes anytime from your
                account page.
              </p>
              <Link
                href="/me"
                className="mt-3 inline-flex text-xs font-semibold text-caramel-ink underline decoration-caramel/30 underline-offset-2 transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
              >
                Open My Account
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}

function SuggestLoadingCard() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading suggestion form"
      className="space-y-4 rounded-xl border border-espresso/15 bg-white p-6 dark:border-white/14 dark:bg-[#1c1612] sm:p-8"
    >
      <div className="h-4 w-36 animate-pulse rounded bg-stone-200 dark:bg-[#251d17]" />
      <div className="h-8 w-64 animate-pulse rounded bg-stone-200 dark:bg-[#251d17]" />
      <div className="h-4 w-full max-w-md animate-pulse rounded bg-stone-100 dark:bg-[#251d17]/70" />
      <div className="h-10 w-44 animate-pulse rounded-lg bg-stone-200 dark:bg-[#251d17]" />
    </div>
  );
}

async function SuggestionFormWithParams({
  searchParams,
}: {
  searchParams: Promise<SuggestSearchParams>;
}) {
  await connection();
  const resolved = await searchParams;
  const {
    spot: spotKey,
    cafe: cafeName,
    edit,
    address,
    city,
    facebookUrl,
    lat: rawLat,
    lng: rawLng,
  } = resolved;

  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(resolved)) {
    if (typeof v === "string" && v.trim()) query.set(k, v);
  }
  const qs = query.toString();
  const nextPath = safeNextPath(`/suggest${qs ? `?${qs}` : ""}`);

  const supabase = await getServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  if (!user) {
    return (
      <div className="rounded-xl border border-espresso/18 bg-white p-6 shadow-[5px_5px_0_0_rgba(35,26,18,0.06)] dark:border-white/14 dark:bg-[#1c1612] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] sm:p-8">
        <h2 className="font-display text-2xl font-bold text-espresso dark:text-[#f5efe6] sm:text-3xl">
          Sign in to suggest{cafeName ? ` ${cafeName}` : " a cafe"}
        </h2>
        <p className="mt-2 max-w-[54ch] text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
          Google sign-in prevents automated spam and attaches your submissions
          to your account so you can track moderator updates.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <GoogleSignInButton nextPath={nextPath} />
          <Link
            href="/explore"
            className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-4 text-xs font-semibold text-espresso/80 transition hover:border-espresso/35 hover:text-espresso dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
          >
            <ArrowLeft className="size-3.5" />
            Back to map
          </Link>
        </div>
      </div>
    );
  }

  if (edit) {
    const cafe = await getCafeBySlug(edit);
    if (!cafe) notFound();
    return (
      <SuggestionForm
        key={`edit:${cafe.slug}`}
        editCafe={cafe}
        signInNextPath={nextPath}
      />
    );
  }

  const parsedLat = rawLat?.trim() ? Number(rawLat) : null;
  const parsedLng = rawLng?.trim() ? Number(rawLng) : null;
  const hasValidCoords =
    parsedLat !== null &&
    parsedLng !== null &&
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const formKey = `new:${spotKey ?? ""}|${cafeName ?? ""}|${address ?? ""}|${city ?? ""}|${facebookUrl ?? ""}|${hasValidCoords ? `${parsedLat},${parsedLng}` : ""}`;

  return (
    <SuggestionForm
      key={formKey}
      defaultSpotKey={spotKey ?? ""}
      defaultCafeName={cafeName ?? ""}
      defaultAddress={address ?? ""}
      defaultCity={city ?? ""}
      defaultFacebookUrl={facebookUrl ?? ""}
      defaultLat={hasValidCoords ? parsedLat : null}
      defaultLng={hasValidCoords ? parsedLng : null}
      signInNextPath={nextPath}
    />
  );
}
