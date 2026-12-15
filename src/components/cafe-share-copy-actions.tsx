"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { showToast } from "@/lib/toast";

interface CafeShareCopyActionsProps {
  cafeName: string;
  fullAddress: string;
  sharePath: string;
  size?: "sm" | "md";
  variant?: "buttons" | "icon";
  /** Overrides the wrapper layout, e.g. to slot the buttons into a grid. */
  className?: string;
}

export function CafeShareCopyActions({
  cafeName,
  fullAddress,
  sharePath,
  size = "sm",
  variant = "buttons",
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

  const isIcon = variant === "icon";

  const buttonClass = isIcon
    ? "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-stone-100/80 text-espresso/70 transition active:scale-[0.96] hover:bg-stone-200/70 hover:text-espresso dark:bg-[#251d17] dark:text-[#d8cdc0] dark:hover:bg-[#2d241c] dark:hover:text-[#f5efe6] touch-manipulation sm:size-8"
    : size === "md"
      ? "inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-stone-100/80 px-2.5 text-xs font-semibold text-espresso/80 transition active:scale-[0.98] hover:bg-stone-200/70 hover:text-espresso dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:bg-[#2d241c] touch-manipulation sm:justify-start sm:px-4 sm:text-sm"
      : "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-espresso/14 bg-[#faf7f2] px-2.5 text-xs font-medium text-espresso/85 transition active:scale-[0.98] hover:border-espresso/30 hover:bg-white dark:border-white/14 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30 touch-manipulation sm:h-8 sm:justify-start sm:px-2.5";

  return (
    <div className={className ?? `flex flex-wrap items-center ${isIcon ? "gap-1.5" : "gap-2"}`}>
      <button
        type="button"
        onClick={() => void handleShare()}
        aria-label={copiedAction === "share" ? "Link copied" : `Share ${cafeName}`}
        title={copiedAction === "share" ? "Link copied" : "Share"}
        className={buttonClass}
      >
        {copiedAction === "share" ? (
          <>
            <Check
              className="size-3.5 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            {!isIcon && "Link copied"}
          </>
        ) : (
          <>
            <Share2
              className={`size-3.5 ${isIcon ? "text-espresso/65 dark:text-[#d8cdc0]" : "text-caramel dark:text-amber-400"}`}
              aria-hidden="true"
            />
            {!isIcon && "Share"}
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => void handleCopyAddress()}
        aria-label={copiedAction === "address" ? "Address copied" : `Copy address for ${cafeName}`}
        title={copiedAction === "address" ? "Address copied" : "Copy address"}
        className={buttonClass}
      >
        {copiedAction === "address" ? (
          <>
            <Check
              className="size-3.5 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            {!isIcon && "Address copied"}
          </>
        ) : (
          <>
            <Copy
              className={`size-3.5 ${isIcon ? "text-espresso/65 dark:text-[#d8cdc0]" : "text-espresso/60 dark:text-[#b8a998]"}`}
              aria-hidden="true"
            />
            {!isIcon && "Copy address"}
          </>
        )}
      </button>
    </div>
  );
}
