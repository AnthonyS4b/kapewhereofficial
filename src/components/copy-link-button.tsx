"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { showToast } from "@/lib/toast";

export default function CopyLinkButton({ className = "" }: { className?: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const url = window.location.href;
    let ok = false;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        ok = true;
      }
    } catch {
      // Fall back to execCommand below when Clipboard API is unavailable or blocked.
    }

    if (!ok) {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = url;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        textarea.style.pointerEvents = "none";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, url.length);
        ok = document.execCommand("copy");
        document.body.removeChild(textarea);
      } catch {
        // Ignore if copy is completely blocked in this context.
      }
    }

    if (ok) {
      setCopied(true);
      showToast({
        id: "clipboard",
        tone: "success",
        title: "Link copied",
        description: "Ready to paste and share",
        durationMs: 2600,
      });
      window.setTimeout(() => setCopied(false), 2000);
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
