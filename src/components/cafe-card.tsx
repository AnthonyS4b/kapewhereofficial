import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  estimateStay,
  formatDistance,
  getWorkScore,
  hoursLabel,
  noiseLabel,
  outletLabel,
  priceBandLabel,
} from "@/lib/cafes";
import { getSamplePhotosFor } from "@/lib/sample-photos";
import type { Cafe } from "@/lib/types";
import { SaveCafeButton } from "@/components/save-cafe-button";
import { VerifiedBadge } from "@/components/verified-badge";
import { WorkScoreBadge } from "@/components/work-score";
import { toSavedFromCurated } from "@/lib/saved-cafes";

interface CafeCardProps {
  cafe: Cafe;
  openNow: boolean | null;
  distance: number | null;
}

export function CafeCard({ cafe, openNow, distance }: CafeCardProps) {
  const { score } = getWorkScore(cafe);
  const budget = estimateStay(cafe);
  const leadPhoto = getSamplePhotosFor(cafe.slug)[0];

  return (
    <div className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-espresso/14 bg-white transition hover:border-espresso/30 hover:shadow-[4px_4px_0_0_rgba(35,26,18,0.06)] dark:border-white/12 dark:bg-[#1c1612] dark:hover:border-white/28 dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.4)]">
      <div className="absolute right-3 bottom-3 z-10">
        <SaveCafeButton cafe={toSavedFromCurated(cafe)} variant="icon" />
      </div>
      <Link href={`/cafes/${cafe.slug}`} className="flex min-w-0 flex-1 flex-col">
      <div
        className="relative h-40 overflow-hidden"
        style={{
          backgroundImage: `linear-gradient(135deg, ${cafe.toneFrom}, ${cafe.toneTo})`,
        }}
      >
        <Image
          src={leadPhoto.src}
          alt={`${leadPhoto.alt} (sample photo)`}
          fill
          sizes="(max-width: 640px) 100vw, 350px"
          className="object-cover transition duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-espresso/25 via-transparent to-espresso/45" />
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <VerifiedBadge
            verifiedAt={cafe.verifiedAt}
            confirmations={cafe.confirmations}
            compact
          />
          <WorkScoreBadge score={score} />
        </div>

        <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-espresso/75 backdrop-blur">
            {openNow === null
              ? hoursLabel(cafe)
              : openNow
                ? "Open now"
                : "Closed now"}
          </span>
          {distance !== null && (
            <span className="rounded-full bg-espresso/75 px-2.5 py-1 text-[11px] font-semibold text-cream backdrop-blur">
              {formatDistance(distance)}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-display text-lg font-semibold leading-tight text-espresso transition group-hover:text-caramel dark:text-[#f5efe6] dark:group-hover:text-amber-400">
              {cafe.name}
            </h3>
            <p className="mt-0.5 truncate text-xs text-espresso/65 dark:text-[#b8a998]">
              {cafe.neighborhood} ({priceBandLabel(cafe.priceBand)})
            </p>
          </div>
          <ArrowUpRight className="mt-1 size-4 shrink-0 text-espresso/30 transition group-hover:text-caramel dark:text-[#b8a998]/50 dark:group-hover:text-amber-400" />
        </div>

        <p className="mt-2 line-clamp-2 text-sm leading-6 text-espresso/65 dark:text-[#b8a998]">
          {cafe.description}
        </p>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat
            label="Wifi"
            value={cafe.wifiMbps ? `${cafe.wifiMbps} Mbps` : "No wifi"}
          />
          <Stat
            label="Outlets"
            value={outletLabel(cafe.outletCoverage)}
          />
          <Stat
            label="Noise"
            value={noiseLabel(cafe.noiseLevel)}
          />
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-espresso/10 py-3 pl-0 pr-11 dark:border-white/10">
          <span className="whitespace-nowrap text-xs font-semibold text-espresso/70 dark:text-[#f5efe6]/85">
            ~₱{budget} for 3 hrs
          </span>
          <span className="truncate text-[11px] text-espresso/65 dark:text-[#b8a998]">
            {cafe.tags.slice(0, 2).join(", ")}
          </span>
        </div>
      </div>
    </Link>
    </div>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg bg-stone-50 px-2 py-1.5 dark:bg-[#251d17]">
      <p className="text-[11px] font-medium text-espresso/60 dark:text-[#b8a998]">
        {label}
      </p>
      <p className="mt-0.5 truncate text-[11px] font-semibold text-espresso/80 dark:text-[#f5efe6]">
        {value}
      </p>
    </div>
  );
}
