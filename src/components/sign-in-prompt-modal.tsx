"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import {
  OPEN_SIGNIN_PROMPT_EVENT,
  type SignInPromptDetail,
} from "@/lib/auth-client";
import { setPendingSaveCafe } from "@/lib/saved-cafes";

/**
 * Contextual Google sign-in prompt shown when a signed-out visitor tries to
 * save a cafe or perform an account-only action.
 */
export default function SignInPromptModal() {
  const [prompt, setPrompt] = useState<SignInPromptDetail | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<SignInPromptDetail>).detail ?? {};
      setErrorMessage(null);
      setPrompt(detail);
    };

    window.addEventListener(OPEN_SIGNIN_PROMPT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_SIGNIN_PROMPT_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!prompt) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        setPendingSaveCafe(null);
        setPrompt(null);
      }
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown, { capture: true });
    };
  }, [prompt]);

  if (!prompt) return null;

  function closeModal() {
    setPendingSaveCafe(null);
    setPrompt(null);
  }

  const cafeName = prompt.cafe?.name;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-prompt-heading"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeModal();
      }}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-espresso/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="kw-sheet-enter relative w-full max-w-md overflow-hidden rounded-t-3xl border border-espresso/12 bg-white px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] pt-3 shadow-2xl dark:border-white/12 dark:bg-[#191410] sm:rounded-2xl sm:p-6">
        <div
          aria-hidden="true"
          className="relative mx-auto mb-3 h-1 w-9 rounded-full bg-espresso/20 dark:bg-white/25 sm:hidden"
        />
        <div className="relative">
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close sign-in prompt"
            className="absolute -right-2 -top-1 grid size-10 place-items-center rounded-full text-espresso/55 transition hover:bg-espresso/[0.06] hover:text-espresso active:scale-92 dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
          >
            <X className="size-5" />
          </button>

          <div className="flex items-center gap-3 pr-8">
            <div>
              <h2
                id="signin-prompt-heading"
                className="font-display text-2xl font-bold leading-tight text-espresso dark:text-[#f5efe6]"
              >
                {cafeName
                  ? `Sign in to save ${cafeName}`
                  : "Sign in to save cafes"}
              </h2>
            </div>
          </div>

          <p className="mt-3 text-sm leading-6 text-espresso/70 dark:text-[#b8a998]">
            Continue with Google to bookmark cafes, keep your shortlist synced
            across devices, and submit cafe updates without spam.
          </p>

          {errorMessage && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/50 dark:text-amber-200"
            >
              {errorMessage}
            </p>
          )}

          <div className="mt-5">
            <GoogleSignInButton
              variant="primary"
              className="w-full"
              onError={(message) => setErrorMessage(message)}
            />
          </div>

          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-full px-4 py-1.5 text-xs font-medium text-espresso/60 transition hover:bg-espresso/[0.05] hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/[0.08] dark:hover:text-[#f5efe6]"
            >
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
