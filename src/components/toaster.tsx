"use client";

import Image from "next/image";
import { useRef } from "react";
import { X } from "lucide-react";
import {
  dismissToast,
  pauseToastTimer,
  resumeToastTimer,
  useToasts,
  type ToastRecord,
  type ToastTone,
} from "@/lib/toast";

interface ToastGlyphProps {
  className?: string;
}

function BookmarkCupIcon({ className = "" }: ToastGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M5.5 4.5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v16.7l-6.5-3.9-6.5 3.9V4.5Z" />
      <path d="M9.4 7.8h4.6v2.1a2.3 2.3 0 0 1-4.6 0V7.8Z" />
      <path d="M14 8.3h.8a.95.95 0 0 1 0 1.9H14" />
    </svg>
  );
}

function RoastStampCheckIcon({ className = "" }: ToastGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 3.2 14.3 4.8l2.8-.2 1.2 2.5 2.4 1.4-.4 2.8 1.2 2.5-1.9 2.1.2 2.8-2.6.9-1.5 2.4-2.8-.6-2.4 1.5-2.2-1.8-2.8.3-1-2.6-2.5-1.2.6-2.8-1.3-2.5 2-1.9-.1-2.8 2.7-.8 1.4-2.5 2.7.8L12 3.2Z" />
      <path d="m8.8 12.2 2.1 2.1 4.4-4.5" />
    </svg>
  );
}

function CoffeeSaucerToastIcon({ className = "" }: ToastGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M9.4 6.2c-.4-1.1.8-1.8.4-3" />
      <path d="M13.4 6.2c-.4-1.1.8-1.8.4-3" />
      <path d="M5.5 8.8h11v3.6a5.5 5.5 0 0 1-11 0V8.8Z" />
      <path d="M16.5 10h1.7a1.9 1.9 0 0 1 0 3.8h-1.7" />
      <path d="M4.8 20.5h12.4" />
    </svg>
  );
}

function CupHouseToastIcon({ className = "" }: ToastGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M3 10.2 11.5 3.5 20 10.2" />
      <path d="M5.5 8.5v5.8c0 4 2.7 6 6 6s6-2 6-6V8.5" />
      <path d="M9.6 20.1v-3.9a1.9 1.9 0 0 1 3.8 0v3.9" />
      <path d="M17.5 12h1.3a2 2 0 0 1 0 4h-1.3" />
    </svg>
  );
}

function PinAlertIcon({ className = "" }: ToastGlyphProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 21.2s6.8-6 6.8-11.4a6.8 6.8 0 1 0-13.6 0c0 5.4 6.8 11.4 6.8 11.4Z" />
      <path d="M12 7v4.2" />
      <path d="M12 14.3h.01" />
    </svg>
  );
}

const TONE_STYLE: Record<
  ToastTone,
  { badge: string; icon: (props: ToastGlyphProps) => React.ReactNode }
> = {
  save: {
    badge:
      "bg-amber-100/90 text-caramel-ink ring-1 ring-caramel/20 dark:bg-amber-400/16 dark:text-amber-400 dark:ring-amber-400/25",
    icon: BookmarkCupIcon,
  },
  auth: {
    badge:
      "bg-espresso text-cream ring-1 ring-espresso/15 dark:bg-amber-400 dark:text-[#14100d] dark:ring-amber-400/30",
    icon: CupHouseToastIcon,
  },
  success: {
    badge:
      "bg-emerald-100/90 text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-emerald-500/16 dark:text-emerald-400 dark:ring-emerald-400/25",
    icon: RoastStampCheckIcon,
  },
  info: {
    badge:
      "bg-espresso/[0.08] text-espresso ring-1 ring-espresso/10 dark:bg-white/10 dark:text-[#f5efe6] dark:ring-white/15",
    icon: CoffeeSaucerToastIcon,
  },
  warning: {
    badge:
      "bg-amber-100/90 text-amber-800 ring-1 ring-amber-500/25 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-400/25",
    icon: PinAlertIcon,
  },
};

function ToastMedallion({ toast }: { toast: ToastRecord }) {
  const style = TONE_STYLE[toast.tone];
  const Icon = style.icon;

  if (toast.tone === "auth" && (toast.avatarUrl || toast.initials)) {
    return (
      <span className="relative grid size-9 shrink-0 place-items-center">
        {toast.avatarUrl ? (
          <Image
            src={toast.avatarUrl}
            alt=""
            width={36}
            height={36}
            className="size-9 rounded-full object-cover ring-2 ring-espresso/15 dark:ring-amber-400/45"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-9 place-items-center rounded-full bg-espresso text-xs font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]"
          >
            {toast.initials}
          </span>
        )}
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-[#FAF7F2] dark:ring-[#191410]"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`grid size-9 shrink-0 place-items-center rounded-xl ${style.badge}`}
    >
      <Icon className="size-5" />
    </span>
  );
}

function ToastCard({ toast }: { toast: ToastRecord }) {
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  return (
    <div
      key={`${toast.id}-${toast.revision}`}
      role="status"
      aria-live="polite"
      onMouseEnter={() => pauseToastTimer(toast.id)}
      onMouseLeave={() => resumeToastTimer(toast.id)}
      onFocus={() => pauseToastTimer(toast.id)}
      onBlur={() => resumeToastTimer(toast.id)}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement | null)?.closest("button")) return;
        dragStartRef.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerUp={(event) => {
        const start = dragStartRef.current;
        dragStartRef.current = null;
        if (!start) return;
        const dy = event.clientY - start.y;
        const dx = event.clientX - start.x;
        if (dy < -28 || dx > 48) {
          dismissToast(toast.id);
        }
      }}
      onPointerCancel={() => {
        dragStartRef.current = null;
      }}
      className="kw-toast-enter pointer-events-auto relative rounded-2xl border border-espresso/14 bg-[#FAF7F2]/96 px-3.5 py-3 shadow-[0_14px_34px_-8px_rgba(35,26,18,0.24),0_3px_10px_rgba(35,26,18,0.08)] backdrop-blur-xl supports-[backdrop-filter]:bg-[#FAF7F2]/88 dark:border-white/14 dark:bg-[#191410]/96 dark:shadow-[0_18px_42px_rgba(0,0,0,0.68)] dark:supports-[backdrop-filter]:bg-[#191410]/88"
    >
      <div className="flex items-center gap-3">
        <ToastMedallion toast={toast} />

        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[13.5px] font-bold leading-snug text-espresso dark:text-[#f5efe6]">
            {toast.title}
          </p>
          {toast.description && (
            <p className="mt-0.5 truncate text-xs leading-tight text-espresso/65 dark:text-[#b8a998]">
              {toast.description}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.onClick();
                dismissToast(toast.id);
              }}
              className="rounded-full bg-espresso px-3 py-1.5 text-[11px] font-bold text-cream transition hover:bg-espresso/90 active:scale-95 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300 touch-manipulation"
            >
              {toast.action.label}
            </button>
          )}

          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="-mr-1 grid size-7 place-items-center rounded-full text-espresso/45 transition hover:bg-espresso/[0.07] hover:text-espresso active:scale-92 dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Toaster() {
  const toasts = useToasts();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-3 top-[calc(3.9rem+env(safe-area-inset-top,0px))] z-[75] mx-auto flex max-w-sm flex-col gap-2 print:hidden lg:inset-x-auto lg:bottom-5 lg:right-5 lg:top-auto lg:mx-0 lg:w-[372px] lg:max-w-none lg:flex-col-reverse"
    >
      {toasts.map((toast) => (
        <ToastCard key={`${toast.id}-${toast.revision}`} toast={toast} />
      ))}
    </div>
  );
}
