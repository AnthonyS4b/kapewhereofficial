import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { PH_COFFEE_CORRIDORS } from "@/lib/areas";

const FIRST_AREA =
  PH_COFFEE_CORRIDORS.find((area) => area.name === "Dasmariñas") ??
  PH_COFFEE_CORRIDORS[6];

const VERIFY_FIELDS = [
  "Opening hours",
  "Wi-Fi speed",
  "Power outlets",
  "Room noise",
  "Seats",
  "3-hour stay cost",
] as const;

export default function HomeAreaStart() {
  const mapHref = `/explore?preset=${encodeURIComponent(FIRST_AREA.name)}`;

  return (
    <div className="mt-7 grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
      <Link
        href={mapHref}
        className="group relative overflow-hidden rounded-2xl border border-espresso/15 bg-white p-5 transition hover:border-espresso/30 hover:shadow-[4px_4px_0_0_rgba(35,26,18,0.06)] dark:border-white/12 dark:bg-[#1c1612] dark:hover:border-white/28 dark:hover:shadow-[0_10px_24px_rgba(0,0,0,0.35)] sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-caramel-ink dark:text-amber-400">
              First area · work specs in progress
            </p>
            <h3 className="mt-2 font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-4xl">
              {FIRST_AREA.name}
            </h3>
            <p className="mt-1.5 text-sm leading-6 text-espresso/65 dark:text-[#b8a998]">
              {FIRST_AREA.tagline}
            </p>
          </div>
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-espresso/15 bg-[#faf7f2] text-caramel-ink dark:border-white/12 dark:bg-[#251d17] dark:text-amber-400">
            <MapPin className="size-5" aria-hidden="true" />
          </span>
        </div>

        <p className="mt-5 max-w-[56ch] text-sm leading-6 text-espresso/75 dark:text-[#b8a998]">
          The live map is open now. We&apos;re adding verified hours, Wi-Fi,
          outlets, noise, seats, and three-hour stay costs cafe by cafe.
        </p>

        <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-espresso transition group-hover:text-caramel-ink dark:text-[#f5efe6] dark:group-hover:text-amber-400">
          Open the {FIRST_AREA.name} map
          <ArrowRight
            className="size-4 transition group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </Link>

      <aside className="flex flex-col justify-between rounded-2xl border border-espresso/15 bg-[#f3ede2]/70 p-5 dark:border-white/12 dark:bg-[#191410]/80 sm:p-6">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-caramel-ink dark:text-amber-400">
            What we check
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-espresso/75 dark:text-[#b8a998]">
            {VERIFY_FIELDS.map((field) => (
              <li key={field} className="flex items-start gap-1.5">
                <span
                  aria-hidden="true"
                  className="mt-1.5 size-1 shrink-0 rounded-full bg-caramel dark:bg-amber-400"
                />
                {field}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-5 text-espresso/60 dark:text-[#b8a998]/80">
            We publish a field only after it is checked. Until then, the map
            shows live OpenStreetMap pins.
          </p>
        </div>
      </aside>
    </div>
  );
}
