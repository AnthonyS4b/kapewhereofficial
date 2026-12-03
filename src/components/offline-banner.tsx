"use client";

import Link from "next/link";
import { WifiOff } from "lucide-react";
import { useOffline } from "next/offline";

export default function OfflineBanner() {
  const isOffline = useOffline();

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-900/15 bg-amber-50/95 text-amber-950"
    >
      <div className="mx-auto flex max-w-6xl items-start gap-2.5 px-4 py-2.5 sm:items-center">
        <WifiOff className="mt-0.5 size-4 shrink-0 text-amber-800 sm:mt-0" />
        <p className="min-w-0 flex-1 text-xs leading-5 text-amber-950/85">
          <span className="font-semibold text-amber-950">You&apos;re offline.</span>{" "}
          Saved cafes and recently viewed pages still work. Live maps, nearby
          cafes, and directions need a connection.
        </p>
        <Link
          href="/offline"
          className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold text-amber-900 underline-offset-2 transition hover:bg-amber-900/10 hover:underline"
        >
          Offline guide
        </Link>
      </div>
    </div>
  );
}
