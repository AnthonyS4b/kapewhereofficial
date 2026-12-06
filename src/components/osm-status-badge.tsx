import type { OsmOpenStatus } from "@/lib/nearby";

const TONE: Record<OsmOpenStatus["state"], string> = {
  open: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/50 dark:bg-emerald-950/60 dark:text-emerald-300",
  closed: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/50 dark:bg-rose-950/60 dark:text-rose-300",
  unavailable: "border-stone-200 bg-stone-100 text-stone-600 dark:border-white/12 dark:bg-[#251d17] dark:text-[#b8a998]",
  unknown: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-300",
};

export function OsmStatusBadge({ status }: { status: OsmOpenStatus }) {
  const pillTone = TONE[status.state];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${pillTone}`}
    >
      {status.label}
    </span>
  );
}
