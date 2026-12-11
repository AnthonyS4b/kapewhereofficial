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
 * Inspects file magic bytes to validate JPEG, PNG, or WebP without trusting
 * client-supplied MIME headers or extensions.
 */
export function detectImageExtension(
  bytes: Uint8Array,
): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  // PNG: 89 50 4E 47
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { ext: "png", mime: "image/png" };
  }
  // WEBP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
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
