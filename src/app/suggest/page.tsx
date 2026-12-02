import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import DitherBackground from "@/components/dither-background";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import SuggestionForm from "@/components/suggestion-form";
import { getCafeBySlug } from "@/lib/queries";
import { safeNextPath } from "@/lib/auth";
import { getServerClient } from "@/lib/supabase/server";
import { ArrowLeft } from "lucide-react";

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

export default function SuggestPage({
  searchParams,
}: {
  searchParams: Promise<SuggestSearchParams>;
}) {
  return (
    <>
      <section className="relative overflow-hidden border-b border-espresso/10">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto max-w-3xl px-4 pb-10 pt-12 sm:pb-12 sm:pt-16">
          <div className="inline-flex items-center rounded-full border border-espresso/15 bg-white/70 px-3 py-1 text-[11px] font-semibold text-espresso/65 backdrop-blur">
            Community suggestions
          </div>
          <h1 className="mt-5 font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Help improve the map.
          </h1>
          <p className="mt-3 max-w-xl text-base leading-7 text-espresso/65">
            Add a missing cafe or correct details on an existing one. A link, a
            photo, or a quick note is enough — we review every suggestion before
            publishing.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-medium text-espresso/65">
            <span>Reviewed before publishing</span>
            <span className="text-espresso/25">·</span>
            <span>Philippines · Open cafe directory</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-8 sm:py-10">
        <Suspense fallback={<SuggestLoadingCard />}>
          <SuggestionFormWithParams searchParams={searchParams} />
        </Suspense>
      </section>
    </>
  );
}

function SuggestLoadingCard() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading suggestion form"
      className="space-y-4 rounded-2xl border border-espresso/10 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="h-4 w-36 animate-pulse rounded bg-stone-200" />
      <div className="h-8 w-64 animate-pulse rounded bg-stone-200" />
      <div className="h-4 w-full max-w-md animate-pulse rounded bg-stone-100" />
      <div className="h-11 w-44 animate-pulse rounded-xl bg-stone-200" />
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
      <div className="rounded-2xl border border-espresso/10 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
          Google account required
        </p>
        <h2 className="mt-2 font-display text-2xl font-bold text-espresso sm:text-3xl">
          Sign in to suggest{cafeName ? ` ${cafeName}` : " a cafe"}
        </h2>
        <p className="mt-2 max-w-lg text-sm leading-6 text-espresso/70">
          Signing in with Google prevents automated spam and lets you track
          approval updates for every cafe suggestion or schedule fix you submit.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <GoogleSignInButton nextPath={nextPath} />
          <Link
            href="/explore"
            className="inline-flex h-12 items-center gap-1.5 px-3 text-xs font-semibold text-espresso/65 transition hover:text-espresso"
          >
            <ArrowLeft className="size-3.5" />
            Back to cafes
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
