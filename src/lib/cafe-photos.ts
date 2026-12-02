export const CAFE_PHOTOS_BUCKET = "cafe-photos";
export const MAX_UPLOAD_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type PhotoSourceType = "community" | "wikimedia" | "osm";

export interface CafeRealPhoto {
  id: string;
  url: string;
  caption: string;
  attribution: string | null;
  sourceUrl: string | null;
  sourceType: PhotoSourceType;
}

export interface UploadedPhotoDraft {
  storagePath: string;
  publicUrl: string;
  caption?: string;
}

/**
 * Builds the public object URL for a file stored inside Supabase Storage `cafe-photos`.
 */
export function buildStoragePhotoUrl(storagePath: string): string | null {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const trimmed = storagePath.trim();
  if (!baseUrl || !trimmed) return null;
  const segments = trimmed
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean);
  if (segments.length === 0) return null;
  const encodedPath = segments
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${baseUrl}/storage/v1/object/public/${CAFE_PHOTOS_BUCKET}/${encodedPath}`;
}
