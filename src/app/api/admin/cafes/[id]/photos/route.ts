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
  detectImageExtension,
  MAX_PHOTO_BYTES,
} from "@/lib/cafe-photos";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  const rawAlt = formData.get("alt");
  const rawCredit = formData.get("credit");
  const alt =
    (typeof rawAlt === "string" ? rawAlt.trim().slice(0, 180) : "") ||
    `${cafe.name} photo`;
  const credit =
    (typeof rawCredit === "string" ? rawCredit.trim().slice(0, 120) : "") ||
    "KapeWhere";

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

  const { data: lastPhoto } = await adminClient
    .from("cafe_photos")
    .select("sort_order")
    .eq("cafe_id", id)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextSortOrder =
    lastPhoto && typeof lastPhoto.sort_order === "number"
      ? lastPhoto.sort_order + 1
      : 0;

  const { data: inserted, error: insertErr } = await adminClient
    .from("cafe_photos")
    .insert({
      cafe_id: id,
      storage_path: storagePath,
      alt,
      credit,
      sort_order: nextSortOrder,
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
