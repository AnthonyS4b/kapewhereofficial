import { verifiedDateLabel, verifiedLabel } from "@/lib/cafes";

interface VerifiedBadgeProps {
  verifiedAt: string;
  confirmations?: number;
  compact?: boolean;
  className?: string;
}

export function VerifiedBadge({
  verifiedAt,
  confirmations = 0,
  compact = false,
  className = "",
}: VerifiedBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-espresso/70 ring-1 ring-espresso/10 backdrop-blur dark:bg-[#1c1612]/90 dark:text-[#f5efe6]/85 dark:ring-white/15 ${className}`}
      title={`Last updated ${verifiedDateLabel(verifiedAt)}`}
    >
      <span>Updated {verifiedLabel(verifiedAt)}</span>
      {!compact && confirmations > 0 && (
        <span className="text-espresso/65 dark:text-[#b8a998]">· {confirmations}</span>
      )}
    </span>
  );
}
