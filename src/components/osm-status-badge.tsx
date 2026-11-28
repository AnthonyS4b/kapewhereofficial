import type { OsmOpenStatus } from "@/lib/nearby";

const TONE: Record<OsmOpenStatus["state"], string> = {
  open: "border-emerald-200 bg-emerald-50 text-emerald-800",
  closed: "border-rose-200 bg-rose-50 text-rose-800",
  unavailable: "border-stone-200 bg-stone-100 text-stone-600",
  unknown: "border-amber-200 bg-amber-50 text-amber-800",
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
