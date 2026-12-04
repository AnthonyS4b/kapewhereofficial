import { NextResponse } from "next/server";
import {
  requireAdminApi,
  revalidateCafeCatalog,
  writeAuditLog,
} from "@/lib/admin-auth";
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

  if (source === "spot_photos") {
    const { data: existing } = await adminClient
      .from("spot_photos")
      .select("id, storage_path, spot_key")
      .eq("id", photoId)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }
    removedStoragePath = existing.storage_path;
    await adminClient.from("spot_photos").delete().eq("id", photoId);
  } else {
    const { data: existing } = await adminClient
      .from("cafe_photos")
      .select("id, storage_path, cafe_id")
      .eq("id", photoId)
      .eq("cafe_id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }
    removedStoragePath = existing.storage_path;
    await adminClient.from("cafe_photos").delete().eq("id", photoId);
  }

  if (removedStoragePath) {
    await adminClient.storage
      .from(CAFE_PHOTOS_BUCKET)
      .remove([removedStoragePath])
      .catch(() => null);
  }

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
