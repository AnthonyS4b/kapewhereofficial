"use client";

import { useEffect, useSyncExternalStore } from "react";
import { extractAuthUser, safeNextPath, type AuthUserSummary } from "@/lib/auth";
import {
  setPendingSaveCafe,
  syncSavedSpotsForUser,
  type SaveableCafe,
} from "@/lib/saved-cafes";
import {
  getBrowserClient,
  isSupabaseAuthConfigured,
} from "@/lib/supabase/browser";

export interface AuthClientState {
  user: AuthUserSummary | null;
  loading: boolean;
  configured: boolean;
}

export interface SignInPromptDetail {
  reason?: "save" | "suggest";
  cafe?: SaveableCafe;
}

const AUTH_EVENT = "kapewhere:auth-state";
export const OPEN_SIGNIN_PROMPT_EVENT = "kapewhere:open-signin-prompt";

const SERVER_STATE: AuthClientState = {
  user: null,
  loading: false,
  configured: false,
};

let currentState: AuthClientState = {
  user: null,
  loading: isSupabaseAuthConfigured(),
  configured: isSupabaseAuthConfigured(),
};

let initialized = false;
let authVersion = 0;

function publishAuthState(next: AuthClientState) {
  currentState = next;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_EVENT));
  }
}

function subscribeAuth(callback: () => void) {
  window.addEventListener(AUTH_EVENT, callback);
  return () => window.removeEventListener(AUTH_EVENT, callback);
}

function getAuthSnapshot(): AuthClientState {
  return currentState;
}

function getServerAuthSnapshot(): AuthClientState {
  return SERVER_STATE;
}

function initAuthSync() {
  if (typeof window === "undefined" || initialized) return;
  initialized = true;

  const configured = isSupabaseAuthConfigured();
  const supabase = getBrowserClient();

  if (!supabase) {
    publishAuthState({ user: null, loading: false, configured });
    return;
  }

  supabase.auth.onAuthStateChange((_event, session) => {
    authVersion += 1;
    const summary = extractAuthUser(session?.user);
    publishAuthState({ user: summary, loading: false, configured: true });
    void syncSavedSpotsForUser(summary?.id ?? null);
  });

  const initialVersion = authVersion;
  void supabase.auth
    .getUser()
    .then(({ data, error }) => {
      if (authVersion !== initialVersion) return;
      const summary = error ? null : extractAuthUser(data.user);
      publishAuthState({ user: summary, loading: false, configured: true });
      void syncSavedSpotsForUser(summary?.id ?? null);
    })
    .catch(() => {
      if (authVersion !== initialVersion) return;
      publishAuthState({ user: null, loading: false, configured: true });
      void syncSavedSpotsForUser(null);
    });
}

/**
 * Subscribes to live Supabase Auth user state and synchronizes cloud bookmarks on login.
 */
export function useAuthSession(): AuthClientState {
  const state = useSyncExternalStore(
    subscribeAuth,
    getAuthSnapshot,
    getServerAuthSnapshot,
  );

  useEffect(() => {
    initAuthSync();
  }, []);

  return state;
}

export function openSignInPrompt(detail: SignInPromptDetail = {}) {
  if (typeof window === "undefined") return;
  if (detail.reason === "save" && detail.cafe) {
    setPendingSaveCafe(detail.cafe);
  }
  window.dispatchEvent(
    new CustomEvent<SignInPromptDetail>(OPEN_SIGNIN_PROMPT_EVENT, { detail }),
  );
}

export async function signInWithGoogle(nextPath?: string): Promise<string | null> {
  const supabase = getBrowserClient();
  if (!supabase) {
    return "Google sign-in isn't configured in environment variables yet.";
  }

  const targetNext = safeNextPath(
    nextPath ?? `${window.location.pathname}${window.location.search}`,
  );
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(targetNext)}`;

  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });

    if (error) {
      return error.message || "Could not start Google sign-in. Try again.";
    }

    return null;
  } catch {
    return "Could not reach Google sign-in. Check your connection and try again.";
  }
}

export async function signOutUser(): Promise<void> {
  authVersion += 1;
  publishAuthState({ user: null, loading: false, configured: isSupabaseAuthConfigured() });
  void syncSavedSpotsForUser(null);

  const supabase = getBrowserClient();
  if (!supabase) return;
  await supabase.auth.signOut();
}
