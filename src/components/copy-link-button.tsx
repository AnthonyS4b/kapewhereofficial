"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";

export default function CopyLinkButton({ className = "" }: { className?: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be unavailable in restricted contexts.
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border border-espresso/16 bg-white px-3 text-xs font-semibold text-espresso/80 transition hover:border-espresso/35 hover:text-espresso ${className}`}
    >
      {copied ? (
        <>
          <Check className="size-3.5 text-emerald-700" />
          Link copied
        </>
      ) : (
        <>
          <Link2 className="size-3.5 text-caramel" />
          Copy link
        </>
      )}
    </button>
  );
}
