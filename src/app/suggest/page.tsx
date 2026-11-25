import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import SuggestionForm from "@/components/suggestion-form";
import { getCafeBySlug } from "@/lib/queries";
import { Coffee, MapPin, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Suggest a cafe",
  description:
    "Know a good study or work cafe in the Philippines, or spotted something out of date? Suggest a cafe or correction to KapeWhere. No account needed.",
};

export default function SuggestPage({
  searchParams,
}: {
  searchParams: Promise<{ cafe?: string; edit?: string }>;
}) {
  return (
    <>
      <section className="relative overflow-hidden border-b border-espresso/10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_#f0dcc0_0%,_transparent_55%),radial-gradient(ellipse_at_bottom_left,_#dce7d9_0%,_transparent_50%)]" />
        <div className="relative mx-auto max-w-3xl px-4 pb-10 pt-12 sm:pb-12 sm:pt-16">
          <div className="inline-flex items-center gap-2 rounded-full border border-espresso/15 bg-white/70 px-3 py-1 text-[11px] font-semibold text-espresso/65 backdrop-blur">
            <Coffee className="size-3.5 text-caramel" />
            Community suggestions
          </div>
          <h1 className="mt-5 font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Help improve the map.
          </h1>
          <p className="mt-3 max-w-xl text-base leading-7 text-espresso/65">
            Add a missing cafe or correct details on an existing one. A link, a
            photo, or a quick note is enough — we verify every change before
            publishing.
          </p>
          <div className="mt-5 flex flex-wrap gap-4 text-[11px] font-medium text-espresso/65">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-emerald-700" />
              Reviewed before publishing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-3.5 text-caramel" />
              Metro Manila first
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-8 sm:py-10">
        <Suspense fallback={<SuggestionForm />}>
          <SuggestionFormWithParams searchParams={searchParams} />
        </Suspense>
      </section>
    </>
  );
}

async function SuggestionFormWithParams({
  searchParams,
}: {
  searchParams: Promise<{ cafe?: string; edit?: string }>;
}) {
  const { cafe: cafeName, edit } = await searchParams;

  if (edit) {
    const cafe = await getCafeBySlug(edit);
    if (!cafe) notFound();
    return <SuggestionForm editCafe={cafe} />;
  }

  return <SuggestionForm defaultCafeName={cafeName ?? ""} />;
}
