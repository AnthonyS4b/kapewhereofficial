import { NextResponse } from "next/server";
import {
  requireAdminApi,
  revalidateCafeCatalog,
  writeAuditLog,
} from "@/lib/admin-auth";
import { invalidateCafePhotoCache } from "@/lib/cafe-photo-cache";
import { CAFE_PHOTOS_BUCKET } from "@/lib/cafe-photos";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; photoId: string }> },
) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  const { id, photoId } = await context.params;
  if (!UUID_RE.test(id) || !UUID_RE.test(photoId)) {
    return NextResponse.json({ error: "Invalid identifier." }, { status: 400 });
  }

  const source = new URL(request.url).searchParams.get("source") || "cafe_photos";
  const { adminClient, actor } = guard;

  const { data: cafe } = await adminClient
    .from("cafes")
    .select("slug")
    .eq("id", id)
    .maybeSingle();

  let removedStoragePath: string | null = null;
  let siblingSpotKey: string | null = id;

  if (source === "spot_photos") {
    const { data: existing, error: lookupErr } = await adminClient
      .from("spot_photos")
      .select("id, storage_path, spot_key")
      .eq("id", photoId)
      .eq("spot_key", id)
      .maybeSingle();

    if (lookupErr) {
      return NextResponse.json(
        { error: "Could not load photo record." },
        { status: 500 },
      );
    }

    if (!existing) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }

    removedStoragePath = existing.storage_path;
    siblingSpotKey = existing.spot_key;

    const { error: deleteErr } = await adminClient
      .from("spot_photos")
      .delete()
      .eq("id", photoId)
      .eq("spot_key", id);

    if (deleteErr) {
      console.error("Failed deleting spot_photos row", deleteErr);
      return NextResponse.json(
        { error: "Could not delete photo." },
        { status: 500 },
      );
    }

    // Remove matching cafe_photos copy for the same cafe & storage path so it does not linger.
    if (removedStoragePath) {
      await adminClient
        .from("cafe_photos")
        .delete()
        .eq("cafe_id", id)
        .eq("storage_path", removedStoragePath);
    }
  } else {
    const { data: existing, error: lookupErr } = await adminClient
      .from("cafe_photos")
      .select("id, storage_path, cafe_id")
      .eq("id", photoId)
      .eq("cafe_id", id)
      .maybeSingle();

    if (lookupErr) {
      return NextResponse.json(
        { error: "Could not load photo record." },
        { status: 500 },
      );
    }

    if (!existing) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }

    removedStoragePath = existing.storage_path;

    const { error: deleteErr } = await adminClient
      .from("cafe_photos")
      .delete()
      .eq("id", photoId)
      .eq("cafe_id", id);

    if (deleteErr) {
      console.error("Failed deleting cafe_photos row", deleteErr);
      return NextResponse.json(
        { error: "Could not delete photo." },
        { status: 500 },
      );
    }

    // Clean up any sibling spot_photos rows referencing this same promoted file
    // so the deleted photo does not reappear as a broken 404 image.
    if (removedStoragePath) {
      await adminClient
        .from("spot_photos")
        .delete()
        .eq("storage_path", removedStoragePath);
    }
  }

  // Only remove the Storage object when no remaining DB row references it.
  if (removedStoragePath) {
    const [remainingCafePhotos, remainingSpotPhotos] = await Promise.all([
      adminClient
        .from("cafe_photos")
        .select("id", { count: "exact", head: true })
        .eq("storage_path", removedStoragePath),
      adminClient
        .from("spot_photos")
        .select("id", { count: "exact", head: true })
        .eq("storage_path", removedStoragePath),
    ]);

    const refCount =
      (remainingCafePhotos.count ?? 0) + (remainingSpotPhotos.count ?? 0);
    if (refCount === 0) {
      await adminClient.storage
        .from(CAFE_PHOTOS_BUCKET)
        .remove([removedStoragePath])
        .catch(() => null);
    }
  }

  invalidateCafePhotoCache(siblingSpotKey);
  invalidateCafePhotoCache(id);
  revalidateCafeCatalog(cafe?.slug);

  await writeAuditLog({
    adminClient,
    actorId: actor.id,
    action: "delete_photo",
    entity: "photo",
    entityId: photoId,
    before: { cafe_id: id, source, storage_path: removedStoragePath },
    after: null,
  });

  return NextResponse.json({ ok: true });
}
