import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  requireAdminApi,
  revalidateCafeCatalog,
  writeAuditLog,
} from "@/lib/admin-auth";
import { invalidateCafePhotoCache } from "@/lib/cafe-photo-cache";
import {
  buildStoragePhotoUrl,
  CAFE_PHOTOS_BUCKET,
  MAX_PHOTO_BYTES,
} from "@/lib/cafe-photos";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function detectImageExtension(
  bytes: Uint8Array,
): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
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

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid cafe ID." }, { status: 400 });
  }

  const { adminClient, actor } = guard;
  const { data: cafe } = await adminClient
    .from("cafes")
    .select("id, slug, name")
    .eq("id", id)
    .maybeSingle();

  if (!cafe) {
    return NextResponse.json({ error: "Cafe not found." }, { status: 404 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  const file = formData.get("file");
  const alt = String(formData.get("alt") ?? "").trim().slice(0, 180) || `${cafe.name} photo`;
  const credit = String(formData.get("credit") ?? "").trim().slice(0, 120) || "KapeWhere";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Select an image file to upload." }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_PHOTO_BYTES) {
    return NextResponse.json(
      { error: "Image must be under 5 MB." },
      { status: 400 },
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const detected = detectImageExtension(bytes);
  if (!detected) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, and WebP images are supported." },
      { status: 400 },
    );
  }

  const storagePath = `admin/${id}/${crypto.randomUUID()}.${detected.ext}`;
  const { error: uploadErr } = await adminClient.storage
    .from(CAFE_PHOTOS_BUCKET)
    .upload(storagePath, bytes, {
      contentType: detected.mime,
      upsert: false,
    });

  if (uploadErr) {
    console.error("Admin photo upload failed", uploadErr);
    return NextResponse.json(
      { error: "Could not upload image to storage." },
      { status: 500 },
    );
  }

  const { count } = await adminClient
    .from("cafe_photos")
    .select("id", { count: "exact", head: true })
    .eq("cafe_id", id);

  const { data: inserted, error: insertErr } = await adminClient
    .from("cafe_photos")
    .insert({
      cafe_id: id,
      storage_path: storagePath,
      alt,
      credit,
      sort_order: count ?? 0,
      created_by: actor.id,
    })
    .select("id, storage_path, alt, credit, sort_order, created_at")
    .single();

  if (insertErr || !inserted) {
    await adminClient.storage.from(CAFE_PHOTOS_BUCKET).remove([storagePath]);
    return NextResponse.json(
      { error: "Could not save photo record." },
      { status: 500 },
    );
  }

  invalidateCafePhotoCache(id);
  revalidateCafeCatalog(cafe.slug);

  await writeAuditLog({
    adminClient,
    actorId: actor.id,
    action: "upload_photo",
    entity: "photo",
    entityId: inserted.id,
    before: null,
    after: { cafe_id: id, storage_path: storagePath, alt },
  });

  return NextResponse.json(
    {
      ok: true,
      photo: {
        id: inserted.id,
        source: "cafe_photos",
        storagePath: inserted.storage_path,
        url: buildStoragePhotoUrl(inserted.storage_path) ?? "",
        alt: inserted.alt,
        credit: inserted.credit,
        sortOrder: inserted.sort_order,
        createdAt: inserted.created_at,
      },
    },
    { status: 201 },
  );
}
