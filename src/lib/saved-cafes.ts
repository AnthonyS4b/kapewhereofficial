"use client";

import { useSyncExternalStore } from "react";
import type { NearbyCafe } from "@/lib/nearby";
import { getBrowserClient } from "@/lib/supabase/browser";
import type { Cafe } from "@/lib/types";

export interface SavedCafe {
  id: string;
  kind: "osm" | "curated";
  slug?: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  openingHours: string | null;
  savedAt: number;
}

export type SaveableCafe = Omit<SavedCafe, "savedAt">;

interface SavedSpotRow {
  user_id: string;
  spot_key: string;
  kind: "osm" | "curated";
  slug: string | null;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  opening_hours: string | null;
  saved_at: string;
}

const STORAGE_KEY = "kapewhere:saved-cafes:v1";
const PENDING_SAVE_KEY = "kapewhere:pending-save";
const SAVED_EVENT = "kapewhere:saved-cafes";
const EMPTY_LIST: readonly SavedCafe[] = [];

let cachedRaw: string | null | undefined;
let cachedList: readonly SavedCafe[] = EMPTY_LIST;
let activeCloudUserId: string | null = null;
let lastSyncedUserId: string | null = null;

function parseSaved(raw: string | null): readonly SavedCafe[] {
  if (!raw) return EMPTY_LIST;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY_LIST;
    return parsed.filter(
      (item): item is SavedCafe =>
        typeof item === "object" &&
        item !== null &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.lat === "number" &&
        typeof item.lng === "number",
    );
  } catch {
    return EMPTY_LIST;
  }
}

function readSnapshot(): readonly SavedCafe[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    cachedList = parseSaved(raw);
    return cachedList;
  } catch {
    return EMPTY_LIST;
  }
}

function writeList(next: readonly SavedCafe[]) {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(next);
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota / private mode failures gracefully.
  }
  cachedRaw = serialized;
  cachedList = next;
  window.dispatchEvent(new Event(SAVED_EVENT));
}

function subscribeSaved(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      cachedRaw = undefined;
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(SAVED_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(SAVED_EVENT, callback);
  };
}

function getServerSnapshot(): readonly SavedCafe[] {
  return EMPTY_LIST;
}

function rowToSavedCafe(row: SavedSpotRow): SavedCafe {
  const parsedTime = Date.parse(row.saved_at);
  return {
    id: row.spot_key,
    kind: row.kind === "curated" ? "curated" : "osm",
    ...(row.slug ? { slug: row.slug } : {}),
    name: row.name,
    address: row.address ?? "",
    city: row.city ?? "",
    lat: row.lat,
    lng: row.lng,
    openingHours: row.opening_hours,
    savedAt: Number.isFinite(parsedTime) ? parsedTime : Date.now(),
  };
}

function toCloudRow(userId: string, item: SavedCafe) {
  return {
    user_id: userId,
    spot_key: item.id,
    kind: item.kind,
    slug: item.slug ?? null,
    name: item.name,
    address: item.address,
    city: item.city,
    lat: item.lat,
    lng: item.lng,
    opening_hours: item.openingHours,
    saved_at: new Date(item.savedAt).toISOString(),
  };
}

/**
 * Merges guest local bookmarks into Supabase `saved_spots` once per signed-in session.
 */
export async function syncSavedSpotsForUser(userId: string | null) {
  activeCloudUserId = userId;
  if (!userId) {
    lastSyncedUserId = null;
    return;
  }
  if (lastSyncedUserId === userId) return;

  const supabase = getBrowserClient();
  if (!supabase) return;

  const { data, error } = await supabase
    .from("saved_spots")
    .select("*")
    .eq("user_id", userId)
    .order("saved_at", { ascending: false });

  if (error) {
    // Gracefully stay in localStorage mode if migration 0003 is not yet applied.
    return;
  }

  lastSyncedUserId = userId;

  const cloudItems = ((data ?? []) as SavedSpotRow[]).map(rowToSavedCafe);
  const cloudById = new Map(cloudItems.map((item) => [item.id, item]));
  const localItems = readSnapshot();

  let pendingCafe: SavedCafe | null = null;
  try {
    const rawPending = window.sessionStorage.getItem(PENDING_SAVE_KEY);
    if (rawPending) {
      window.sessionStorage.removeItem(PENDING_SAVE_KEY);
      const parsed = JSON.parse(rawPending) as Partial<SaveableCafe>;
      if (
        typeof parsed.id === "string" &&
        typeof parsed.name === "string" &&
        typeof parsed.lat === "number" &&
        typeof parsed.lng === "number"
      ) {
        pendingCafe = {
          id: parsed.id,
          kind: parsed.kind === "curated" ? "curated" : "osm",
          ...(parsed.slug ? { slug: parsed.slug } : {}),
          name: parsed.name,
          address: parsed.address ?? "",
          city: parsed.city ?? "",
          lat: parsed.lat,
          lng: parsed.lng,
          openingHours: parsed.openingHours ?? null,
          savedAt: Date.now(),
        };
      }
    }
  } catch {
    // Ignore storage parse issues
  }

  const toUpload = [
    ...localItems.filter((item) => !cloudById.has(item.id)),
    ...(pendingCafe && !cloudById.has(pendingCafe.id) ? [pendingCafe] : []),
  ];

  if (toUpload.length > 0) {
    await supabase
      .from("saved_spots")
      .upsert(
        toUpload.map((item) => toCloudRow(userId, item)),
        { onConflict: "user_id,spot_key" },
      );
  }

  const mergedMap = new Map<string, SavedCafe>();
  for (const item of cloudItems) mergedMap.set(item.id, item);
  for (const item of toUpload) mergedMap.set(item.id, item);

  const merged = [...mergedMap.values()].sort((a, b) => b.savedAt - a.savedAt);
  writeList(merged);
}

export function setPendingSaveCafe(cafe: SaveableCafe | null) {
  if (typeof window === "undefined") return;
  try {
    if (cafe) {
      window.sessionStorage.setItem(PENDING_SAVE_KEY, JSON.stringify(cafe));
    } else {
      window.sessionStorage.removeItem(PENDING_SAVE_KEY);
    }
  } catch {
    // Ignore storage failures
  }
}

export function clearLocalSavedCache() {
  writeList(EMPTY_LIST);
}

/**
 * Reactive shortlist of saved cafes persisted locally and synced to Supabase when signed in.
 */
export function useSavedCafes(): readonly SavedCafe[] {
  return useSyncExternalStore(subscribeSaved, readSnapshot, getServerSnapshot);
}

export function isCafeSaved(saved: readonly SavedCafe[], id: string): boolean {
  return saved.some((item) => item.id === id);
}

export function toggleSavedCafe(cafe: SaveableCafe): boolean {
  const current = readSnapshot();
  const exists = current.some((item) => item.id === cafe.id);
  const userId = activeCloudUserId;
  const supabase = userId ? getBrowserClient() : null;

  if (exists) {
    writeList(current.filter((item) => item.id !== cafe.id));
    if (supabase && userId) {
      void supabase
        .from("saved_spots")
        .delete()
        .eq("user_id", userId)
        .eq("spot_key", cafe.id);
    }
    return false;
  }

  const entry: SavedCafe = { ...cafe, savedAt: Date.now() };
  writeList([entry, ...current]);
  if (supabase && userId) {
    void supabase
      .from("saved_spots")
      .upsert(toCloudRow(userId, entry), { onConflict: "user_id,spot_key" });
  }
  return true;
}

export function removeSavedCafe(id: string) {
  const current = readSnapshot();
  writeList(current.filter((item) => item.id !== id));

  const userId = activeCloudUserId;
  const supabase = userId ? getBrowserClient() : null;
  if (supabase && userId) {
    void supabase
      .from("saved_spots")
      .delete()
      .eq("user_id", userId)
      .eq("spot_key", id);
  }
}

export function clearSavedCafes() {
  writeList(EMPTY_LIST);

  const userId = activeCloudUserId;
  const supabase = userId ? getBrowserClient() : null;
  if (supabase && userId) {
    void supabase.from("saved_spots").delete().eq("user_id", userId);
  }
}

export function findSavedCafeById(id: string): SavedCafe | null {
  return readSnapshot().find((item) => item.id === id) ?? null;
}

export function toSavedFromNearby(cafe: NearbyCafe): SaveableCafe {
  return {
    id: cafe.id,
    kind: "osm",
    name: cafe.name,
    address: cafe.address,
    city: cafe.city,
    lat: cafe.lat,
    lng: cafe.lng,
    openingHours: cafe.openingHours,
  };
}

export function toSavedFromCurated(cafe: Cafe): SaveableCafe {
  return {
    id: cafe.id,
    kind: "curated",
    slug: cafe.slug,
    name: cafe.name,
    address: cafe.address,
    city: cafe.city,
    lat: cafe.lat,
    lng: cafe.lng,
    openingHours: cafe.is24h ? "24/7" : `${cafe.opensAt}-${cafe.closesAt}`,
  };
}

export function savedCafeToFallbackNearby(cafe: SavedCafe): NearbyCafe {
  return {
    id: cafe.id,
    name: cafe.name,
    lat: cafe.lat,
    lng: cafe.lng,
    address: cafe.address,
    city: cafe.city,
    openingHours: cafe.openingHours,
    wifiTag: null,
    wifiFee: null,
    aircon: null,
    outdoorSeating: null,
    phone: null,
    cuisine: [],
    website: null,
  };
}
