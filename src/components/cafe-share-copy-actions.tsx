"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { showToast } from "@/lib/toast";

interface CafeShareCopyActionsProps {
  cafeName: string;
  fullAddress: string;
  sharePath: string;
  size?: "sm" | "md";
  /** Overrides the wrapper layout, e.g. to slot the buttons into a grid. */
  className?: string;
}

export function CafeShareCopyActions({
  cafeName,
  fullAddress,
  sharePath,
  size = "sm",
  className,
}: CafeShareCopyActionsProps) {
  const [copiedAction, setCopiedAction] = useState<"share" | "address" | null>(
    null,
  );

  function markCopied(kind: "share" | "address") {
    setCopiedAction(kind);
    showToast({
      id: "clipboard",
      tone: "success",
      title: kind === "share" ? "Link copied" : "Address copied",
      description: cafeName,
      durationMs: 2600,
    });
    window.setTimeout(() => {
      setCopiedAction((cur) => (cur === kind ? null : cur));
    }, 1800);
  }

  async function handleShare() {
    const shareUrl = `${window.location.origin}${sharePath}`;

    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: `${cafeName} on KapeWhere`,
          text: `${cafeName} — ${fullAddress}`,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      markCopied("share");
    } catch {
      // Clipboard blocked in unsupported contexts.
    }
  }

  async function handleCopyAddress() {
    try {
      await navigator.clipboard.writeText(`${cafeName}, ${fullAddress}`);
      markCopied("address");
    } catch {
      // Clipboard blocked in unsupported contexts.
    }
  }

  const buttonClass =
    size === "md"
      ? "inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-espresso/15 bg-white px-2.5 text-xs font-semibold text-espresso/80 transition active:scale-[0.98] hover:border-espresso/30 hover:text-espresso dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30 touch-manipulation sm:justify-start sm:px-4 sm:text-sm"
      : "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-espresso/14 bg-[#faf7f2] px-2.5 text-xs font-medium text-espresso/85 transition active:scale-[0.98] hover:border-espresso/30 hover:bg-white dark:border-white/14 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30 touch-manipulation sm:h-8 sm:justify-start sm:px-2.5";

  return (
    <div className={className ?? "flex flex-wrap items-center gap-2"}>
      <button
        type="button"
        onClick={() => void handleShare()}
        className={buttonClass}
      >
        {copiedAction === "share" ? (
          <>
            <Check
              className="size-3.5 text-emerald-700"
              aria-hidden="true"
            />
            Link copied
          </>
        ) : (
          <>
            <Share2 className="size-3.5 text-caramel dark:text-amber-400" aria-hidden="true" />
            Share
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => void handleCopyAddress()}
        className={buttonClass}
      >
        {copiedAction === "address" ? (
          <>
            <Check
              className="size-3.5 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            Address copied
          </>
        ) : (
          <>
            <Copy
              className="size-3.5 text-espresso/60 dark:text-[#b8a998]"
              aria-hidden="true"
            />
            Copy address
          </>
        )}
      </button>
    </div>
  );
}
