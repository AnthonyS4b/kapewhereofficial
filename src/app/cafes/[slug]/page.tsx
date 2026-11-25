import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  Clock,
  GraduationCap,
  Info,
  Laptop,
  MapPin,
  Navigation,
  PencilLine,
  Plug,
  ShieldCheck,
  Smartphone,
  Snowflake,
  Users,
  Volume2,
  Wifi,
} from "lucide-react";
import { VerifiedBadge } from "@/components/verified-badge";
import { WorkScorePanel } from "@/components/work-score";
import {
  closedDaysLabel,
  estimateStay,
  getWorkScore,
  hoursLabel,
  laptopLabel,
  noiseLabel,
  outletLabel,
  priceBandLabel,
} from "@/lib/cafes";
import { getCafeBySlug, getCafeSlugs } from "@/lib/queries";

export async function generateStaticParams() {
  const slugs = await getCafeSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cafe = await getCafeBySlug(slug);

  if (!cafe) return { title: "Cafe not found" };

  const wifi = cafe.wifiMbps ? `${cafe.wifiMbps} Mbps wifi` : "no wifi";

  return {
    title: `${cafe.name} — ${cafe.neighborhood} work cafe`,
    description: `${cafe.name} in ${cafe.neighborhood}, ${cafe.city}: ${wifi}, ${outletLabel(
      cafe.outletCoverage,
    ).toLowerCase()} with outlets, ${noiseLabel(cafe.noiseLevel).toLowerCase()} noise.`,
  };
}

export default async function CafePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cafe = await getCafeBySlug(slug);

  if (!cafe) notFound();

  const { score, breakdown } = getWorkScore(cafe);
  const budget = estimateStay(cafe);
  const closed = closedDaysLabel(cafe);
  const mapUrl = `https://www.google.com/maps/dir/?api=1&destination=${cafe.lat},${cafe.lng}`;
  const transitUrl = `${mapUrl}&travelmode=transit`;
  const walkUrl = `${mapUrl}&travelmode=walking`;
  const suggestUrl = `/suggest?edit=${encodeURIComponent(cafe.slug)}`;

  const essentials = [
    {
      icon: Wifi,
      label: "Wifi",
      value: cafe.wifiMbps ? `${cafe.wifiMbps} Mbps` : "No wifi",
    },
    {
      icon: Plug,
      label: "Outlets",
      value: outletLabel(cafe.outletCoverage),
    },
    {
      icon: Volume2,
      label: "Noise",
      value: noiseLabel(cafe.noiseLevel),
    },
    {
      icon: Snowflake,
      label: "Aircon",
      value: cafe.aircon ? "Yes" : "No / al fresco",
    },
    {
      icon: Laptop,
      label: "Laptop policy",
      value: laptopLabel(cafe.laptopPolicy),
    },
    {
      icon: Clock,
      label: "Time limit",
      value: cafe.timeLimitMins ? `${cafe.timeLimitMins} min` : "No limit",
    },
    {
      icon: Banknote,
      label: "Min spend",
      value: cafe.minSpend ? `₱${cafe.minSpend}` : "None",
    },
    {
      icon: Users,
      label: "Seats",
      value: `${cafe.seats} seats`,
    },
  ];

  const scoreRows = [
    {
      label: "Wifi",
      value: breakdown.wifi,
      max: 25,
      note: cafe.wifiMbps ? `${cafe.wifiMbps} Mbps` : "No wifi",
    },
    {
      label: "Outlets",
      value: breakdown.outlets,
      max: 25,
      note: outletLabel(cafe.outletCoverage),
    },
    {
      label: "Noise",
      value: breakdown.noise,
      max: 20,
      note: noiseLabel(cafe.noiseLevel),
    },
    {
      label: "Laptop policy",
      value: breakdown.policy,
      max: 15,
      note: laptopLabel(cafe.laptopPolicy),
    },
    {
      label: "Time limit",
      value: breakdown.time,
      max: 10,
      note: cafe.timeLimitMins ? `${cafe.timeLimitMins} min` : "No limit",
    },
    {
      label: "Value",
      value: breakdown.value,
      max: 5,
      note: cafe.minSpend ? `₱${cafe.minSpend} min spend` : "No min spend",
    },
  ];

  return (
    <div className="pb-16">
      <div
        className="relative h-52 overflow-hidden sm:h-64"
        style={{
          backgroundImage: `linear-gradient(135deg, ${cafe.toneFrom}, ${cafe.toneTo})`,
        }}
      >
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 25%, white 0, transparent 35%), radial-gradient(circle at 78% 65%, white 0, transparent 30%)",
          }}
        />
      </div>

      <div className="mx-auto max-w-5xl px-4">
        <div className="relative -mt-20">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-espresso/70 shadow-sm ring-1 ring-espresso/10 backdrop-blur transition hover:text-espresso"
          >
            <ArrowLeft className="size-3.5" />
            All cafes
          </Link>

          <div className="mt-3 rounded-2xl border border-espresso/10 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-espresso/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-espresso/65">
                    {cafe.neighborhood}
                  </span>
                  <span className="rounded-full bg-espresso/5 px-2.5 py-1 text-[10px] font-bold text-espresso/65">
                    {priceBandLabel(cafe.priceBand)}
                  </span>
                  {cafe.studentDiscount && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800">
                      <GraduationCap className="size-3" />
                      Student discount
                    </span>
                  )}
                </div>

                <h1 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
                  {cafe.name}
                </h1>

                <p className="mt-2 flex items-start gap-1.5 text-sm text-espresso/65">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-caramel" />
                  {cafe.address}, {cafe.city}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <VerifiedBadge
                    verifiedAt={cafe.verifiedAt}
                    confirmations={cafe.confirmations}
                  />
                  <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-1 text-[11px] font-medium text-espresso/70">
                    <Clock className="size-3" />
                    {hoursLabel(cafe)}
                  </span>
                </div>
              </div>

              <div className="w-full shrink-0 sm:w-44">
                <WorkScorePanel score={score} />
              </div>
            </div>

            <p className="mt-5 max-w-2xl text-sm leading-7 text-espresso/65">
              {cafe.description}
            </p>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <a
                href={mapUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90"
              >
                <Navigation className="size-4" />
                Directions
                <ArrowUpRight className="size-3.5 opacity-60" />
              </a>
              <Link
                href={suggestUrl}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-espresso/15 bg-white px-5 text-sm font-semibold text-espresso/75 transition hover:border-espresso/30 hover:text-espresso"
              >
                <PencilLine className="size-4" />
                Suggest an edit
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="space-y-6">
            <section className="rounded-2xl border border-espresso/10 bg-white p-5 sm:p-6">
              <h2 className="font-display text-xl font-semibold">
                Work essentials
              </h2>
              <p className="mt-1 text-xs text-espresso/65">
                What actually matters when you plan to stay a while.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {essentials.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="rounded-xl bg-stone-50 p-3"
                    >
                      <Icon className="size-4 text-caramel" />
                      <p className="mt-2 text-[9px] font-semibold uppercase tracking-wider text-espresso/65">
                        {item.label}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-espresso/80">
                        {item.value}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-espresso/10 bg-white p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold">
                    Why this score?
                  </h2>
                  <p className="mt-1 text-xs text-espresso/65">
                    The work score is a transparent 0–5 summary. Judge the
                    breakdown yourself.
                  </p>
                </div>
                <span className="rounded-full bg-espresso px-2.5 py-1 text-xs font-bold text-cream">
                  {score.toFixed(1)}/5
                </span>
              </div>

              <div className="mt-5 space-y-3.5">
                {scoreRows.map((row) => (
                  <div key={row.label}>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-semibold text-espresso/70">
                        {row.label}
                      </span>
                      <span className="text-espresso/65">{row.note}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full bg-caramel"
                        style={{ width: `${(row.value / row.max) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-espresso/10 bg-white p-5 sm:p-6">
              <h2 className="font-display text-xl font-semibold">
                What people order
              </h2>
              <ul className="mt-3 divide-y divide-espresso/10">
                {cafe.menuHighlights.map((item) => (
                  <li
                    key={item.name}
                    className="flex items-center justify-between gap-4 py-2.5 text-sm"
                  >
                    <span className="text-espresso/75">{item.name}</span>
                    <span className="font-semibold">₱{item.price}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[11px] text-espresso/65">
                Sample menu highlights. Prices may change; confirm in-store.
              </p>
            </section>

            <section className="rounded-2xl border border-espresso/10 bg-white p-5 sm:p-6">
              <h2 className="font-display text-xl font-semibold">
                How to get there
              </h2>
              <div className="mt-3 flex gap-3 rounded-xl bg-[#eef3ea] p-4">
                <Navigation className="mt-0.5 size-5 shrink-0 text-emerald-700" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-emerald-900">
                    Commute note
                  </p>
                  <p className="mt-1 text-sm leading-6 text-espresso/75">
                    {cafe.commuteNote}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={transitUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/15 px-3 text-xs font-semibold text-espresso/70 transition hover:border-espresso/30 hover:text-espresso"
                >
                  <Navigation className="size-3.5 text-caramel" />
                  Transit directions
                </a>
                <a
                  href={walkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/15 px-3 text-xs font-semibold text-espresso/70 transition hover:border-espresso/30 hover:text-espresso"
                >
                  <MapPin className="size-3.5 text-caramel" />
                  Walking directions
                </a>
              </div>
            </section>
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-espresso/10 bg-white p-5">
              <h2 className="font-display text-lg font-semibold">Plan your stay</h2>
              <dl className="mt-3 divide-y divide-espresso/10 text-sm">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="flex items-center gap-2 text-espresso/65">
                    <CalendarDays className="size-4 text-caramel" />
                    Hours
                  </dt>
                  <dd className="text-right font-semibold">
                    {hoursLabel(cafe)}
                  </dd>
                </div>
                {closed && (
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-espresso/65">Closed</dt>
                    <dd className="text-right font-semibold text-red-700">
                      {closed.replace("Closed ", "")}
                    </dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-espresso/65">Cheapest drink</dt>
                  <dd className="font-semibold">₱{cafe.cheapestDrink}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="flex items-center gap-2 text-espresso/65">
                    <Banknote className="size-4 text-caramel" />
                    3-hour estimate
                  </dt>
                  <dd className="font-semibold">~₱{budget}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="flex items-center gap-2 text-espresso/65">
                    <Users className="size-4 text-caramel" />
                    Seats
                  </dt>
                  <dd className="font-semibold">{cafe.seats}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="flex items-center gap-2 text-espresso/65">
                    <Smartphone className="size-4 text-caramel" />
                    GCash
                  </dt>
                  <dd className="font-semibold">
                    {cafe.gcash ? "Accepted" : "Cash only"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-espresso/10 bg-[#f4efe6] p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-emerald-700" />
                <h2 className="text-sm font-semibold">How we verify</h2>
              </div>
              <p className="mt-2 text-xs leading-5 text-espresso/65">
                Every cafe is checked in person or confirmed by at least three
                visitors. The date on each listing is the last confirmed check,
                not a one-time import.
              </p>
              <p className="mt-2 text-xs leading-5 text-espresso/65">
                See something wrong?{" "}
                <Link
                  href={suggestUrl}
                  className="font-semibold text-caramel-ink underline decoration-caramel/30 underline-offset-2"
                >
                  Suggest an edit
                </Link>
                .
              </p>
            </div>

            <div className="rounded-2xl border border-espresso/10 bg-white p-4">
              <p className="flex items-start gap-2 text-[11px] leading-5 text-espresso/65">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                This is sample data for the walking skeleton. Hours, prices, and
                amenities are placeholders until field verification.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
