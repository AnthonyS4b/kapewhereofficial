import "server-only";

import type { CafeRealPhoto } from "@/lib/cafe-photos";

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

const photoCache = new Map<
  string,
  { expiresAt: number; photos: CafeRealPhoto[] }
>();

export function getCachedCafePhotos(cacheKey: string): CafeRealPhoto[] | null {
  const cached = photoCache.get(cacheKey);
  if (!cached) return null;
  if (cached.expiresAt <= Date.now()) {
    photoCache.delete(cacheKey);
    return null;
  }
  return cached.photos;
}

export function rememberCafePhotos(cacheKey: string, photos: CafeRealPhoto[]) {
  if (photoCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = photoCache.keys().next().value;
    if (oldest) photoCache.delete(oldest);
  }
  photoCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, photos });
}

/**
 * Invalidates in-memory `/api/cafe-photos` entries immediately after admin
 * uploads, deletes, or suggestion approvals. When `spotKey` is provided, only
 * matching keys are cleared; otherwise all cached entries are cleared.
 */
export function invalidateCafePhotoCache(spotKey?: string | null) {
  if (!spotKey) {
    photoCache.clear();
    return;
  }
  const prefix = `${spotKey}|`;
  for (const key of photoCache.keys()) {
    if (key.startsWith(prefix)) {
      photoCache.delete(key);
    }
  }
}
