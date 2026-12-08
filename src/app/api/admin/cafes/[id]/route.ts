import { NextResponse } from "next/server";
import {
  requireAdminApi,
  revalidateCafeCatalog,
  writeAuditLog,
} from "@/lib/admin-auth";
import { invalidateCafePhotoCache } from "@/lib/cafe-photo-cache";
import { CAFE_PHOTOS_BUCKET } from "@/lib/cafe-photos";
import { adminCafeSchema } from "@/lib/admin-validation";
import { getWorkScore } from "@/lib/cafes";
import type { Cafe, PriceBand } from "@/lib/types";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid cafe ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = adminCafeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please review the cafe details.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const { adminClient, actor } = guard;
  const data = parsed.data;

  const { data: existing, error: fetchErr } = await adminClient
    .from("cafes")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr) {
    console.error("Admin cafe lookup error before update", fetchErr);
    return NextResponse.json(
      { error: "Could not load café." },
      { status: 500 },
    );
  }

  if (!existing) {
    return NextResponse.json({ error: "Cafe not found." }, { status: 404 });
  }

  const nextSlug = data.slug?.trim() || existing.slug;
  if (nextSlug !== existing.slug) {
    const { data: conflict } = await adminClient
      .from("cafes")
      .select("id")
      .eq("slug", nextSlug)
      .neq("id", id)
      .maybeSingle();
    if (conflict) {
      return NextResponse.json(
        { error: "That URL slug is already in use by another cafe." },
        { status: 409 },
      );
    }
  }

  const virtualCafe: Cafe = {
    id,
    slug: nextSlug,
    name: data.name,
    description: data.description ?? "",
    address: data.addressLine,
    neighborhood: data.barangay ?? data.city,
    city: data.city,
    lat: data.lat,
    lng: data.lng,
    priceBand: Math.min(4, Math.max(1, data.priceBand)) as PriceBand,
    cheapestDrink: data.cheapestDrink ?? 140,
    avgDrink: data.avgDrink ?? 180,
    opensAt: data.opensAt ?? "08:00",
    closesAt: data.closesAt ?? "21:00",
    is24h: data.is24h,
    closedDays: data.closedDays,
    wifiMbps: data.wifiMbps ?? null,
    outletCoverage: data.outletCoverage,
    noiseLevel: data.noiseLevel,
    aircon: data.aircon,
    laptopPolicy: data.laptopPolicy,
    timeLimitMins: data.timeLimitMins ?? null,
    minSpend: data.minSpend ?? null,
    studentDiscount: data.studentDiscount,
    gcash: data.gcash,
    seats: data.seats,
    tags: data.tags,
    menuHighlights: [],
    commuteNote: data.commuteNote ?? "",
    toneFrom: data.toneFrom ?? "#f3d9b1",
    toneTo: data.toneTo ?? "#d99a5b",
    verifiedAt: new Date().toISOString(),
    confirmations: data.confirmations,
  };
  const workScore = getWorkScore(virtualCafe).score;
  const nowIso = new Date().toISOString();

  const { error: updateErr } = await adminClient
    .from("cafes")
    .update({
      slug: nextSlug,
      name: data.name,
      description: data.description || null,
      address_line: data.addressLine,
      barangay: data.barangay || null,
      city: data.city,
      province: data.province || null,
      lat: data.lat,
      lng: data.lng,
      price_band: data.priceBand,
      cheapest_drink: data.cheapestDrink ?? null,
      avg_drink: data.avgDrink ?? null,
      opens_at: data.is24h ? null : (data.opensAt ?? null),
      closes_at: data.is24h ? null : (data.closesAt ?? null),
      is_24h: data.is24h,
      closed_days: data.closedDays,
      phone: data.phone || null,
      facebook_url: data.facebookUrl ?? null,
      instagram_url: data.instagramUrl ?? null,
      status: data.status,
      work_score: workScore,
      last_verified_at: nowIso,
      verified_by: actor.id,
      confirmations: data.confirmations,
    })
    .eq("id", id);

  if (updateErr) {
    console.error("Admin cafe update error", updateErr);
    if (updateErr.code === "23505") {
      return NextResponse.json(
        { error: "A café with that slug already exists. Choose a different slug." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Could not update café." },
      { status: 500 },
    );
  }

  const upsertAttrs = [
    { key: "outlet_coverage", value: data.outletCoverage },
    { key: "noise_level", value: data.noiseLevel },
    { key: "aircon", value: data.aircon },
    { key: "laptop_policy", value: data.laptopPolicy },
    { key: "student_discount", value: data.studentDiscount },
    { key: "gcash", value: data.gcash },
    { key: "seats", value: data.seats },
    { key: "tags", value: data.tags },
    { key: "commute_note", value: data.commuteNote ?? "" },
    ...(data.toneFrom ? [{ key: "tone_from", value: data.toneFrom }] : []),
    ...(data.toneTo ? [{ key: "tone_to", value: data.toneTo }] : []),
  ].map((item) => ({
    cafe_id: id,
    key: item.key,
    value: item.value,
    confidence: 1.0,
    source: "field",
    last_verified_at: nowIso,
    verified_by: actor.id,
  }));

  const nullableAttrs: Array<[string, number | null | undefined]> = [
    ["wifi_mbps", data.wifiMbps],
    ["time_limit_mins", data.timeLimitMins],
    ["min_spend", data.minSpend],
  ];

  const keysToDelete: string[] = [];
  for (const [key, val] of nullableAttrs) {
    if (val === null || val === undefined) {
      keysToDelete.push(key);
    } else {
      upsertAttrs.push({
        cafe_id: id,
        key,
        value: val,
        confidence: 1.0,
        source: "field",
        last_verified_at: nowIso,
        verified_by: actor.id,
      });
    }
  }

  const { error: attrUpsertErr } = await adminClient
    .from("cafe_attributes")
    .upsert(upsertAttrs, { onConflict: "cafe_id,key" });

  if (attrUpsertErr) {
    console.error("Admin cafe attribute upsert error", attrUpsertErr);
    return NextResponse.json(
      { error: "Café details saved, but updating work specs failed." },
      { status: 500 },
    );
  }

  if (keysToDelete.length > 0) {
    const { error: attrDelErr } = await adminClient
      .from("cafe_attributes")
      .delete()
      .eq("cafe_id", id)
      .in("key", keysToDelete);
    if (attrDelErr) {
      console.error("Admin cafe attribute cleanup error", attrDelErr);
      return NextResponse.json(
        { error: "Café details saved, but clearing old work specs failed." },
        { status: 500 },
      );
    }
  }

  revalidateCafeCatalog(existing.slug);
  if (nextSlug !== existing.slug) revalidateCafeCatalog(nextSlug);

  await writeAuditLog({
    adminClient,
    actorId: actor.id,
    action: "update_cafe",
    entity: "cafe",
    entityId: id,
    before: {
      name: existing.name,
      slug: existing.slug,
      status: existing.status,
      lat: existing.lat,
      lng: existing.lng,
      opens_at: existing.opens_at,
      closes_at: existing.closes_at,
    },
    after: {
      name: data.name,
      slug: nextSlug,
      status: data.status,
      lat: data.lat,
      lng: data.lng,
      opens_at: data.is24h ? null : data.opensAt,
      closes_at: data.is24h ? null : data.closesAt,
    },
  });

  return NextResponse.json({ ok: true, id, slug: nextSlug });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid cafe ID." }, { status: 400 });
  }

  const { adminClient, actor } = guard;
  const { data: existing, error: fetchErr } = await adminClient
    .from("cafes")
    .select("id, slug, name, city, status")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr) {
    console.error("Admin cafe lookup error before delete", fetchErr);
    return NextResponse.json(
      { error: "Could not load café." },
      { status: 500 },
    );
  }

  if (!existing) {
    return NextResponse.json({ error: "Cafe not found." }, { status: 404 });
  }

  // Collect all Storage paths linked to this cafe before cascading deletes.
  const [cafePhotoRowsRes, spotPhotoRowsRes] = await Promise.all([
    adminClient.from("cafe_photos").select("storage_path").eq("cafe_id", id),
    adminClient.from("spot_photos").select("storage_path").eq("spot_key", id),
  ]);

  const candidatePaths = [
    ...new Set([
      ...(cafePhotoRowsRes.data ?? []).map((r) => r.storage_path),
      ...(spotPhotoRowsRes.data ?? []).map((r) => r.storage_path),
    ]),
  ].filter(Boolean);

  const { error: deleteErr } = await adminClient
    .from("cafes")
    .delete()
    .eq("id", id);

  if (deleteErr) {
    console.error("Admin cafe delete error", deleteErr);
    return NextResponse.json(
      { error: "Could not delete cafe." },
      { status: 500 },
    );
  }

  // Also clean up unlinked spot_photos rows referencing this cafe UUID.
  await adminClient.from("spot_photos").delete().eq("spot_key", id);

  // Remove orphaned files from Storage when no other photo record references them.
  if (candidatePaths.length > 0) {
    const [remainingCafePhotos, remainingSpotPhotos] = await Promise.all([
      adminClient
        .from("cafe_photos")
        .select("storage_path")
        .in("storage_path", candidatePaths),
      adminClient
        .from("spot_photos")
        .select("storage_path")
        .in("storage_path", candidatePaths),
    ]);
    const stillUsed = new Set([
      ...(remainingCafePhotos.data ?? []).map((r) => r.storage_path),
      ...(remainingSpotPhotos.data ?? []).map((r) => r.storage_path),
    ]);
    const orphanPaths = candidatePaths.filter((p) => !stillUsed.has(p));
    if (orphanPaths.length > 0) {
      await adminClient.storage
        .from(CAFE_PHOTOS_BUCKET)
        .remove(orphanPaths)
        .catch(() => null);
    }
  }

  invalidateCafePhotoCache(id);
  revalidateCafeCatalog(existing.slug);

  await writeAuditLog({
    adminClient,
    actorId: actor.id,
    action: "delete_cafe",
    entity: "cafe",
    entityId: id,
    before: existing,
    after: null,
  });

  return NextResponse.json({ ok: true });
}
