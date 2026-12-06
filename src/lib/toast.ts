"use client";

import { useSyncExternalStore } from "react";

export type ToastTone = "save" | "auth" | "success" | "info" | "warning";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastInput {
  id?: string;
  title: string;
  description?: string;
  tone?: ToastTone;
  avatarUrl?: string | null;
  initials?: string;
  durationMs?: number;
  action?: ToastAction;
}

export interface ToastRecord {
  id: string;
  revision: number;
  title: string;
  description?: string;
  tone: ToastTone;
  avatarUrl?: string | null;
  initials?: string;
  durationMs: number;
  action?: ToastAction;
}

const DEFAULT_DURATION_MS = 4200;
const MAX_TOASTS = 3;
const AUTH_TOAST_PENDING_KEY = "kapewhere:auth-toast-pending";
const AUTH_TOAST_TTL_MS = 10 * 60 * 1000;
const TOAST_EVENT = "kapewhere:toasts";
const EMPTY_TOASTS: readonly ToastRecord[] = [];

interface TimerMeta {
  timerId: number | null;
  remainingMs: number;
  startedAt: number;
}

let toasts: readonly ToastRecord[] = EMPTY_TOASTS;
let seq = 0;
const timers = new Map<string, TimerMeta>();

function emitToasts() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(TOAST_EVENT));
  }
}

function clearTimer(id: string) {
  const meta = timers.get(id);
  if (meta?.timerId !== null && meta?.timerId !== undefined) {
    window.clearTimeout(meta.timerId);
  }
  timers.delete(id);
}

function startTimer(id: string, durationMs: number) {
  if (typeof window === "undefined" || durationMs <= 0) return;
  clearTimer(id);
  const timerId = window.setTimeout(() => {
    dismissToast(id);
  }, durationMs);
  timers.set(id, {
    timerId,
    remainingMs: durationMs,
    startedAt: Date.now(),
  });
}

export function pauseToastTimer(id: string) {
  if (typeof window === "undefined") return;
  const meta = timers.get(id);
  if (!meta || meta.timerId === null) return;
  window.clearTimeout(meta.timerId);
  const elapsed = Date.now() - meta.startedAt;
  timers.set(id, {
    timerId: null,
    remainingMs: Math.max(400, meta.remainingMs - elapsed),
    startedAt: meta.startedAt,
  });
}

export function resumeToastTimer(id: string) {
  if (typeof window === "undefined") return;
  const meta = timers.get(id);
  if (!meta || meta.timerId !== null) return;
  startTimer(id, meta.remainingMs);
}

export function dismissToast(id: string) {
  clearTimer(id);
  const next = toasts.filter((item) => item.id !== id);
  if (next.length === toasts.length) return;
  toasts = next;
  emitToasts();
}

/**
 * Queues or updates an in-app notification toast. Providing a stable `id`
 * updates an active toast in place rather than stacking duplicates.
 */
export function showToast(input: ToastInput): string {
  if (typeof window === "undefined") return input.id ?? "";

  const id = input.id ?? `kw-toast-${++seq}`;
  const durationMs = input.durationMs ?? DEFAULT_DURATION_MS;
  const existing = toasts.find((item) => item.id === id);

  const record: ToastRecord = {
    id,
    revision: existing ? existing.revision + 1 : 1,
    title: input.title,
    description: input.description,
    tone: input.tone ?? "info",
    avatarUrl: input.avatarUrl,
    initials: input.initials,
    durationMs,
    action: input.action,
  };

  const withoutId = toasts.filter((item) => item.id !== id);
  const next = [...withoutId, record];

  if (next.length > MAX_TOASTS) {
    const evicted = next.slice(0, next.length - MAX_TOASTS);
    for (const item of evicted) {
      clearTimer(item.id);
    }
    toasts = next.slice(-MAX_TOASTS);
  } else {
    toasts = next;
  }

  startTimer(id, durationMs);
  emitToasts();
  return id;
}

function subscribeToasts(callback: () => void) {
  window.addEventListener(TOAST_EVENT, callback);
  return () => window.removeEventListener(TOAST_EVENT, callback);
}

function getToastSnapshot(): readonly ToastRecord[] {
  return toasts;
}

function getServerToastSnapshot(): readonly ToastRecord[] {
  return EMPTY_TOASTS;
}

export function useToasts(): readonly ToastRecord[] {
  return useSyncExternalStore(
    subscribeToasts,
    getToastSnapshot,
    getServerToastSnapshot,
  );
}

export function markPendingSignInToast() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      AUTH_TOAST_PENDING_KEY,
      String(Date.now()),
    );
  } catch {
    // Ignore storage failures
  }
}

export function consumePendingSignInToast(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.sessionStorage.getItem(AUTH_TOAST_PENDING_KEY);
    if (!raw) return false;
    window.sessionStorage.removeItem(AUTH_TOAST_PENDING_KEY);
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts <= AUTH_TOAST_TTL_MS;
  } catch {
    return false;
  }
}
