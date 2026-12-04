"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";

interface CafeShareCopyActionsProps {
  cafeName: string;
  fullAddress: string;
  sharePath: string;
  size?: "sm" | "md";
}

export function CafeShareCopyActions({
  cafeName,
  fullAddress,
  sharePath,
  size = "sm",
}: CafeShareCopyActionsProps) {
  const [copiedAction, setCopiedAction] = useState<"share" | "address" | null>(
    null,
  );

  function markCopied(kind: "share" | "address") {
    setCopiedAction(kind);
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
      ? "inline-flex h-11 items-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-4 text-sm font-semibold text-espresso/80 transition hover:border-espresso/30 hover:text-espresso touch-manipulation"
      : "inline-flex h-8 items-center gap-1.5 rounded-lg border border-espresso/14 bg-[#faf7f2] px-2.5 text-xs font-medium text-espresso/85 transition hover:border-espresso/30 hover:bg-white touch-manipulation";

  return (
    <div className="flex flex-wrap items-center gap-2">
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
            <Share2 className="size-3.5 text-caramel" aria-hidden="true" />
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
              className="size-3.5 text-emerald-700"
              aria-hidden="true"
            />
            Address copied
          </>
        ) : (
          <>
            <Copy
              className="size-3.5 text-espresso/60"
              aria-hidden="true"
            />
            Copy address
          </>
        )}
      </button>
    </div>
  );
}
