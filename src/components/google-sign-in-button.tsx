"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { signInWithGoogle } from "@/lib/auth-client";
import { isSupabaseAuthConfigured } from "@/lib/supabase/browser";

interface GoogleSignInButtonProps {
  nextPath?: string;
  label?: string;
  variant?: "primary" | "outline" | "compact";
  className?: string;
  onError?: (message: string) => void;
}

/**
 * Initiates Supabase Auth Google OAuth 2.0 sign-in with safe redirect return.
 */
export function GoogleSignInButton({
  nextPath,
  label = "Continue with Google",
  variant = "primary",
  className = "",
  onError,
}: GoogleSignInButtonProps) {
  const [pending, setPending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const configured = isSupabaseAuthConfigured();

  async function handleClick() {
    if (!configured) {
      const msg = "Google sign-in requires Supabase configuration.";
      if (onError) onError(msg);
      else setLocalError(msg);
      return;
    }

    setPending(true);
    setLocalError(null);
    const errorMessage = await signInWithGoogle(nextPath);
    if (errorMessage) {
      setPending(false);
      if (onError) onError(errorMessage);
      else setLocalError(errorMessage);
    }
  }

  const baseStyle =
    variant === "compact"
      ? "inline-flex h-8 sm:h-9 items-center justify-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-2.5 sm:px-3 text-xs font-semibold text-espresso shadow-xs transition active:scale-[0.985] hover:border-espresso/30 hover:bg-white disabled:opacity-60 dark:border-white/18 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/32 dark:hover:bg-[#2f251e]"
      : variant === "outline"
        ? "inline-flex h-11 items-center justify-center gap-2.5 rounded-xl border border-espresso/15 bg-white px-4 text-sm font-semibold text-espresso shadow-xs transition active:scale-[0.985] hover:border-espresso/30 hover:bg-stone-50 disabled:opacity-60 dark:border-white/18 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/32 dark:hover:bg-[#2f251e]"
        : "inline-flex h-11 items-center justify-center gap-2.5 rounded-xl bg-espresso px-5 text-sm font-semibold text-cream shadow-sm transition active:scale-[0.985] hover:bg-espresso/90 disabled:opacity-60 dark:bg-[#faf7f2] dark:text-[#14100d] dark:shadow-[0_6px_20px_rgba(0,0,0,0.4)] dark:hover:bg-white dark:active:bg-[#ece4d8]";

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={pending || !configured}
        className={`${baseStyle} ${className}`}
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <GoogleGIcon className="size-4 shrink-0" />
        )}
        <span>{pending ? "Connecting to Google…" : label}</span>
      </button>
      {localError && (
        <p
          role="alert"
          className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/50 dark:text-amber-200"
        >
          {localError}
        </p>
      )}
    </>
  );
}

function GoogleGIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09a7.1 7.1 0 0 1 0-4.18V7.07H2.18A10.99 10.99 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
      />
    </svg>
  );
}
