import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Clock,
  MapPin,
  Plug,
  Users,
  Volume2,
  Wifi,
} from "lucide-react";
import { PH_COFFEE_CORRIDORS } from "@/lib/areas";

const FIRST_AREA =
  PH_COFFEE_CORRIDORS.find((area) => area.name === "Dasmariñas") ??
  PH_COFFEE_CORRIDORS[6];

const VERIFY_FIELDS = [
  { label: "Opening hours", detail: "Manila time", icon: Clock },
  { label: "Wi-Fi speed", detail: "Mbps & access", icon: Wifi },
  { label: "Power outlets", detail: "Seat reach", icon: Plug },
  { label: "Room noise", detail: "Quiet to lively", icon: Volume2 },
  { label: "Seat count", detail: "Indoor & aircon", icon: Users },
  { label: "3-hr stay cost", detail: "Drink & min spend", icon: Banknote },
] as const;

export default function HomeAreaStart() {
  const mapHref = `/explore?preset=${encodeURIComponent(FIRST_AREA.name)}`;

  return (
    <div className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
      <Link
        href={mapHref}
        className="group grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-xl border border-espresso/15 bg-white transition hover:border-espresso/30 hover:shadow-[4px_4px_0_0_rgba(35,26,18,0.06)] dark:border-white/12 dark:bg-[#1c1612] dark:hover:border-white/28 dark:hover:shadow-[0_10px_24px_rgba(0,0,0,0.35)] sm:grid-cols-[minmax(0,1fr)_220px] lg:col-span-7"
      >
        <div className="flex min-w-0 flex-col justify-between p-5 sm:p-7">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                Live map
              </span>
              <span aria-hidden="true" className="text-espresso/30 dark:text-white/25">
                ·
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-espresso/60 dark:text-[#b8a998]">
                {FIRST_AREA.region}
              </span>
            </div>

            <h3 className="mt-2.5 font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-4xl">
              {FIRST_AREA.name}
            </h3>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-espresso/65 dark:text-[#b8a998]">
              <MapPin
                className="size-3.5 shrink-0 text-caramel dark:text-amber-400"
                aria-hidden="true"
              />
              <span className="truncate">{FIRST_AREA.tagline}</span>
            </p>

            <p className="mt-4 max-w-[46ch] text-sm leading-6 text-espresso/75 dark:text-[#b8a998]">
              Live nearby pins, Manila opening hours, and travel distances are
              active now while we verify work-friendly details cafe by cafe.
            </p>
          </div>

          <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-espresso transition group-hover:text-caramel-ink dark:text-[#f5efe6] dark:group-hover:text-amber-400">
            Open the {FIRST_AREA.name} map
            <ArrowRight
              className="size-4 transition group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>

        <div className="relative order-first h-44 overflow-hidden bg-stone-200 dark:bg-[#251d17] sm:order-none sm:h-auto">
          <Image
            src={FIRST_AREA.image}
            alt={FIRST_AREA.imageAlt}
            fill
            sizes="(max-width: 640px) 100vw, 240px"
            className="object-cover transition duration-500 group-hover:scale-[1.04]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/45 via-transparent to-transparent sm:bg-gradient-to-l sm:from-transparent sm:via-transparent sm:to-black/10" />
        </div>
      </Link>

      <aside className="min-w-0 lg:col-span-5">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-caramel-ink dark:text-amber-400">
          What gets verified
        </p>

        <dl className="mt-3 divide-y divide-espresso/12 border-y border-espresso/15 dark:divide-white/12 dark:border-white/15">
          {VERIFY_FIELDS.map((field) => {
            const Icon = field.icon;
            return (
              <div
                key={field.label}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <dt className="flex items-center gap-2 text-xs font-semibold text-espresso dark:text-[#f5efe6]">
                  <Icon
                    className="size-3.5 shrink-0 text-caramel dark:text-amber-400"
                    aria-hidden="true"
                  />
                  {field.label}
                </dt>
                <dd className="text-xs text-espresso/60 dark:text-[#b8a998]">
                  {field.detail}
                </dd>
              </div>
            );
          })}
        </dl>

        <p className="mt-3 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
          Fields stay unrated until checked on-site or reviewed by moderators.
        </p>
      </aside>
    </div>
  );
}
