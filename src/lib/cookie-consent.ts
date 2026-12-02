"use client";

import { useSyncExternalStore } from "react";

export interface CookieConsent {
  v: 1;
  essential: true;
  preferences: boolean;
  analytics: boolean;
  updatedAt: string;
}

export const CONSENT_COOKIE_NAME = "kapewhere_cookie_consent";
export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 days
export const CONSENT_CHANGED_EVENT = "kapewhere:cookie-consent-changed";
export const OPEN_COOKIE_SETTINGS_EVENT = "kapewhere:open-cookie-settings";
const CONSENT_SYNC_STORAGE_KEY = "kapewhere:cookie-consent-sync";

type ConsentSnapshot = CookieConsent | null | "pending";

let cachedRaw: string | null | undefined;
let cachedParsed: CookieConsent | null = null;
let cookiesUnavailable = false;

function readRawConsentCookie(): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${CONSENT_COOKIE_NAME}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return trimmed.slice(prefix.length);
    }
  }
  return null;
}

function parseConsent(raw: string | null): CookieConsent | null {
  if (!raw) return null;
  try {
    const decoded = decodeURIComponent(raw);
    const parsed = JSON.parse(decoded) as Partial<CookieConsent>;
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      parsed.v !== 1 ||
      typeof parsed.preferences !== "boolean" ||
      typeof parsed.analytics !== "boolean"
    ) {
      return null;
    }
    return {
      v: 1,
      essential: true,
      preferences: parsed.preferences,
      analytics: parsed.analytics,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function readCookieConsent(): CookieConsent | null {
  if (typeof document === "undefined") return null;
  if (cookiesUnavailable) return cachedParsed;
  const raw = readRawConsentCookie();
  if (raw === cachedRaw) return cachedParsed;
  cachedRaw = raw;
  cachedParsed = parseConsent(raw);
  return cachedParsed;
}

function notifyConsentChanged() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_SYNC_STORAGE_KEY, String(Date.now()));
  } catch {
    // Ignore when localStorage is unavailable.
  }
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
}

function writeConsentCookie(value: CookieConsent) {
  if (typeof document === "undefined") return;
  const encoded = encodeURIComponent(JSON.stringify(value));
  const secureFlag =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  try {
    document.cookie = `${CONSENT_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${secureFlag}`;
    const persisted = readRawConsentCookie();
    if (persisted === null) {
      // Browser blocked setting cookies; retain choice in memory for this session.
      cookiesUnavailable = true;
      cachedRaw = null;
    } else {
      cookiesUnavailable = false;
      cachedRaw = persisted;
    }
  } catch {
    cookiesUnavailable = true;
    cachedRaw = null;
  }
  cachedParsed = value;
  notifyConsentChanged();
}

export function saveCookieConsent(options: {
  preferences: boolean;
  analytics: boolean;
}): CookieConsent {
  const next: CookieConsent = {
    v: 1,
    essential: true,
    preferences: options.preferences,
    analytics: options.analytics,
    updatedAt: new Date().toISOString(),
  };
  writeConsentCookie(next);
  return next;
}

export function acceptAllCookies(): CookieConsent {
  return saveCookieConsent({ preferences: true, analytics: true });
}

export function rejectOptionalCookies(): CookieConsent {
  return saveCookieConsent({ preferences: false, analytics: false });
}

export function clearCookieConsent() {
  if (typeof document === "undefined") return;
  const secureFlag =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  try {
    document.cookie = `${CONSENT_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
  } catch {
    // Ignore when cookies are blocked.
  }
  cookiesUnavailable = false;
  cachedRaw = null;
  cachedParsed = null;
  notifyConsentChanged();
}

export function openCookieSettings() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
}

function subscribeConsent(callback: () => void) {
  const syncFromCookie = () => {
    cookiesUnavailable = false;
    cachedRaw = undefined;
    callback();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === CONSENT_SYNC_STORAGE_KEY) {
      syncFromCookie();
    }
  };
  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      syncFromCookie();
    }
  };

  window.addEventListener(CONSENT_CHANGED_EVENT, callback);
  window.addEventListener("storage", onStorage);
  document.addEventListener("visibilitychange", onVisibilityChange);
  return () => {
    window.removeEventListener(CONSENT_CHANGED_EVENT, callback);
    window.removeEventListener("storage", onStorage);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}

function getClientSnapshot(): ConsentSnapshot {
  return readCookieConsent();
}

function getServerSnapshot(): ConsentSnapshot {
  return "pending";
}

export function useCookieConsent(): {
  ready: boolean;
  consent: CookieConsent | null;
} {
  const snapshot = useSyncExternalStore(
    subscribeConsent,
    getClientSnapshot,
    getServerSnapshot,
  );
  if (snapshot === "pending") {
    return { ready: false, consent: null };
  }
  return { ready: true, consent: snapshot };
}
