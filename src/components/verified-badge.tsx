import { Clock } from "lucide-react";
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
      className={`inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-1 text-[11px] font-medium text-espresso/70 ring-1 ring-espresso/10 backdrop-blur ${className}`}
      title={`Last updated ${verifiedDateLabel(verifiedAt)}`}
    >
      <Clock className="size-3 text-caramel" />
      <span>Updated {verifiedLabel(verifiedAt)}</span>
      {!compact && confirmations > 0 && (
        <span className="text-espresso/65">· {confirmations}</span>
      )}
    </span>
  );
}
