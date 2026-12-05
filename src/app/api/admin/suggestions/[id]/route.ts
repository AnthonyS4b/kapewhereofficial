import { NextResponse } from "next/server";
import {
  requireAdminApi,
  revalidateCafeCatalog,
  writeAuditLog,
} from "@/lib/admin-auth";
import {
  adminSuggestionActionSchema,
  slugifyCafeName,
} from "@/lib/admin-validation";
import { getWorkScore } from "@/lib/cafes";
import type { Cafe, NoiseLevel, OutletCoverage } from "@/lib/types";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function computeInitialWorkScore(specs: {
  wifiMbps: number | null;
  outletCoverage: OutletCoverage;
  noiseLevel: NoiseLevel;
}): number {
  const draftCafe: Cafe = {
    id: "",
    slug: "",
    name: "",
    description: "",
    address: "",
    neighborhood: "",
    city: "",
    lat: 14.5547,
    lng: 121.0244,
    priceBand: 2,
    cheapestDrink: 140,
    avgDrink: 180,
    opensAt: "08:00",
    closesAt: "21:00",
    closedDays: [],
    wifiMbps: specs.wifiMbps,
    outletCoverage: specs.outletCoverage,
    noiseLevel: specs.noiseLevel,
    aircon: true,
    laptopPolicy: "welcome",
    timeLimitMins: null,
    minSpend: null,
    studentDiscount: false,
    gcash: true,
    seats: 20,
    tags: [],
    menuHighlights: [],
    commuteNote: "",
    toneFrom: "#f3d9b1",
    toneTo: "#d99a5b",
    verifiedAt: new Date().toISOString(),
    confirmations: 1,
  };
  return getWorkScore(draftCafe).score;
}

async function ensureUniqueSlug(
  adminClient: Awaited<ReturnType<typeof requireAdminApi>> extends infer R
    ? R extends { ok: true; adminClient: infer C }
      ? C
      : never
    : never,
  desiredSlug: string,
): Promise<string> {
  const base = desiredSlug || `cafe-${Date.now().toString(36)}`;
  const { data } = await adminClient
    .from("cafes")
    .select("slug")
    .like("slug", `${base}%`);

  const taken = new Set((data ?? []).map((row) => row.slug));
  if (!taken.has(base)) return base;

  for (let i = 2; i < 100; i += 1) {
    const candidate = `${base}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid suggestion ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = adminSuggestionActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid moderation input.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const { adminClient, actor } = guard;
  const { action, adminNote, publishOverrides } = parsed.data;

  const { data: suggestion, error: fetchError } = await adminClient
    .from("suggestions")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    console.error("Could not fetch suggestion", fetchError);
    return NextResponse.json({ error: "Could not load suggestion." }, { status: 500 });
  }

  if (!suggestion) {
    return NextResponse.json({ error: "Suggestion not found." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();

  if (action === "reject" || action === "needs_info") {
    const nextStatus = action === "reject" ? "rejected" : "needs_info";
    const { error: updateError } = await adminClient
      .from("suggestions")
      .update({
        status: nextStatus,
        admin_note: adminNote || null,
        reviewed_by: actor.id,
        reviewed_at: nowIso,
      })
      .eq("id", id);

    if (updateError) {
      return NextResponse.json(
        { error: "Could not update suggestion status." },
        { status: 500 },
      );
    }

    if (action === "reject") {
      await adminClient
        .from("spot_photos")
        .update({ status: "rejected", reviewed_by: actor.id, reviewed_at: nowIso })
        .eq("suggestion_id", id)
        .eq("status", "pending");
    }

    await writeAuditLog({
      adminClient,
      actorId: actor.id,
      action: action === "reject" ? "reject_suggestion" : "request_info_suggestion",
      entity: "suggestion",
      entityId: id,
      before: { status: suggestion.status, admin_note: suggestion.admin_note },
      after: { status: nextStatus, admin_note: adminNote || null },
    });

    return NextResponse.json({ ok: true, status: nextStatus });
  }

  // Action === "approve": publish new cafe or apply edit to existing cafe automatically.
  const payload = (suggestion.payload ?? {}) as Record<string, unknown>;
  const name =
    publishOverrides?.name?.trim() ||
    (typeof payload.name === "string" ? payload.name.trim() : "");
  const addressLine =
    publishOverrides?.addressLine?.trim() ||
    (typeof payload.address === "string" ? payload.address.trim() : "");
  const city =
    publishOverrides?.city?.trim() ||
    (typeof payload.city === "string" && payload.city.trim()
      ? payload.city.trim()
      : "Metro Manila");
  const rawLat =
    publishOverrides?.lat ??
    (typeof payload.lat === "number" ? payload.lat : null);
  const rawLng =
    publishOverrides?.lng ??
    (typeof payload.lng === "number" ? payload.lng : null);

  const rawWifi =
    publishOverrides?.wifiMbps !== undefined
      ? publishOverrides.wifiMbps
      : typeof payload.wifi_mbps === "number"
        ? payload.wifi_mbps
        : null;
  const rawOutlet =
    publishOverrides?.outletCoverage ??
    (payload.outlet_coverage === "none" ||
    payload.outlet_coverage === "some" ||
    payload.outlet_coverage === "most"
      ? payload.outlet_coverage
      : "some");
  const rawNoise =
    publishOverrides?.noiseLevel ??
    (payload.noise_level === "quiet" ||
    payload.noise_level === "moderate" ||
    payload.noise_level === "lively"
      ? payload.noise_level
      : "moderate");
  const facebookUrl =
    publishOverrides?.facebookUrl !== undefined
      ? publishOverrides.facebookUrl
      : typeof payload.facebook_url === "string" && payload.facebook_url.trim()
        ? payload.facebook_url.trim()
        : null;

  let publishedCafeId: string | null = suggestion.cafe_id;
  let publishedSlug: string | null = null;

  if (suggestion.type === "edit" && suggestion.cafe_id) {
    const { data: existingCafe } = await adminClient
      .from("cafes")
      .select("*")
      .eq("id", suggestion.cafe_id)
      .maybeSingle();

    if (!existingCafe) {
      return NextResponse.json(
        { error: "Target cafe for this edit no longer exists." },
        { status: 404 },
      );
    }

    const cafePatch: Record<string, unknown> = {
      name: name || existingCafe.name,
      address_line: addressLine || existingCafe.address_line,
      city: city || existingCafe.city,
      last_verified_at: nowIso,
      verified_by: actor.id,
      confirmations: Number(existingCafe.confirmations ?? 0) + 1,
    };
    if (publishOverrides?.barangay !== undefined) {
      cafePatch.barangay = publishOverrides.barangay || null;
    }
    if (publishOverrides?.description !== undefined) {
      cafePatch.description = publishOverrides.description || existingCafe.description;
    }
    if (rawLat !== null && rawLng !== null) {
      cafePatch.lat = rawLat;
      cafePatch.lng = rawLng;
    }
    if (publishOverrides?.opensAt !== undefined) {
      cafePatch.opens_at = publishOverrides.opensAt;
    }
    if (publishOverrides?.closesAt !== undefined) {
      cafePatch.closes_at = publishOverrides.closesAt;
    }
    if (publishOverrides?.is24h !== undefined) {
      cafePatch.is_24h = publishOverrides.is24h;
    }
    if (publishOverrides?.priceBand !== undefined) {
      cafePatch.price_band = publishOverrides.priceBand;
    }
    if (facebookUrl !== null) {
      cafePatch.facebook_url = facebookUrl;
    }

    const { error: cafeUpdateErr } = await adminClient
      .from("cafes")
      .update(cafePatch)
      .eq("id", existingCafe.id);

    if (cafeUpdateErr) {
      console.error("Failed updating cafe from edit suggestion", cafeUpdateErr);
      return NextResponse.json(
        { error: "Could not apply approved edit to cafe." },
        { status: 500 },
      );
    }

    const attrUpserts: Array<{
      cafe_id: string;
      key: string;
      value: unknown;
      confidence: number;
      source: string;
      last_verified_at: string;
      verified_by: string;
    }> = [];

    if (rawWifi !== null) {
      attrUpserts.push({
        cafe_id: existingCafe.id,
        key: "wifi_mbps",
        value: rawWifi,
        confidence: 0.85,
        source: "community",
        last_verified_at: nowIso,
        verified_by: actor.id,
      });
    }
    if (payload.outlet_coverage !== "unsure" || publishOverrides?.outletCoverage) {
      attrUpserts.push({
        cafe_id: existingCafe.id,
        key: "outlet_coverage",
        value: rawOutlet,
        confidence: 0.85,
        source: "community",
        last_verified_at: nowIso,
        verified_by: actor.id,
      });
    }
    if (payload.noise_level !== "unsure" || publishOverrides?.noiseLevel) {
      attrUpserts.push({
        cafe_id: existingCafe.id,
        key: "noise_level",
        value: rawNoise,
        confidence: 0.85,
        source: "community",
        last_verified_at: nowIso,
        verified_by: actor.id,
      });
    }
    if (publishOverrides?.aircon !== undefined) {
      attrUpserts.push({
        cafe_id: existingCafe.id,
        key: "aircon",
        value: publishOverrides.aircon,
        confidence: 0.85,
        source: "community",
        last_verified_at: nowIso,
        verified_by: actor.id,
      });
    }

    if (attrUpserts.length > 0) {
      await adminClient
        .from("cafe_attributes")
        .upsert(attrUpserts, { onConflict: "cafe_id,key" });
    }

    publishedCafeId = existingCafe.id;
    publishedSlug = existingCafe.slug;
  } else if (suggestion.type === "closed" && suggestion.cafe_id) {
    await adminClient
      .from("cafes")
      .update({
        status: "closed",
        last_verified_at: nowIso,
        verified_by: actor.id,
      })
      .eq("id", suggestion.cafe_id);
  } else {
    // New cafe suggestion: require valid coordinates before publishing publicly.
    if (rawLat === null || rawLng === null) {
      return NextResponse.json(
        {
          error:
            "Coordinates (latitude and longitude) are required before publishing this cafe. Enter coordinates in the review drawer and approve again.",
        },
        { status: 400 },
      );
    }

    if (!name || !addressLine) {
      return NextResponse.json(
        { error: "Cafe name and street address are required to publish." },
        { status: 400 },
      );
    }

    const desiredSlug =
      publishOverrides?.slug?.trim() || slugifyCafeName(name, city);
    const uniqueSlug = await ensureUniqueSlug(adminClient, desiredSlug);
    const workScore = computeInitialWorkScore({
      wifiMbps: rawWifi,
      outletCoverage: rawOutlet,
      noiseLevel: rawNoise,
    });

    const description =
      publishOverrides?.description?.trim() ||
      (typeof suggestion.note === "string" && suggestion.note.trim()) ||
      `${name} in ${city}. Community-submitted coffee spot verified for KapeWhere.`;

    const { data: createdCafe, error: insertCafeErr } = await adminClient
      .from("cafes")
      .insert({
        slug: uniqueSlug,
        name,
        description,
        address_line: addressLine,
        barangay: publishOverrides?.barangay?.trim() || null,
        city,
        lat: rawLat,
        lng: rawLng,
        price_band: publishOverrides?.priceBand ?? 2,
        opens_at: publishOverrides?.is24h
          ? null
          : (publishOverrides?.opensAt ?? "08:00"),
        closes_at: publishOverrides?.is24h
          ? null
          : (publishOverrides?.closesAt ?? "21:00"),
        is_24h: publishOverrides?.is24h ?? false,
        facebook_url: facebookUrl,
        status: "published",
        work_score: workScore,
        last_verified_at: nowIso,
        verified_by: actor.id,
        confirmations: 1,
        created_by: suggestion.submitted_by ?? actor.id,
      })
      .select("id, slug")
      .single();

    if (insertCafeErr || !createdCafe) {
      console.error("Failed publishing cafe from suggestion", insertCafeErr);
      return NextResponse.json(
        { error: insertCafeErr?.message || "Could not publish new cafe listing." },
        { status: 500 },
      );
    }

    publishedCafeId = createdCafe.id;
    publishedSlug = createdCafe.slug;

    const attrs = [
      { key: "outlet_coverage", value: rawOutlet },
      { key: "noise_level", value: rawNoise },
      { key: "aircon", value: publishOverrides?.aircon ?? true },
      { key: "laptop_policy", value: "welcome" },
      { key: "gcash", value: true },
      { key: "seats", value: 20 },
      ...(rawWifi !== null ? [{ key: "wifi_mbps", value: rawWifi }] : []),
    ].map((item) => ({
      cafe_id: createdCafe.id,
      key: item.key,
      value: item.value,
      confidence: 0.85,
      source: "community",
      last_verified_at: nowIso,
      verified_by: actor.id,
    }));

    await adminClient
      .from("cafe_attributes")
      .upsert(attrs, { onConflict: "cafe_id,key" });
  }

  // Promote any linked community spot photos to approved & link to published cafe_photos.
  const spotKey = typeof payload.spot_key === "string" ? payload.spot_key : null;
  const { data: linkedPhotos } = await adminClient
    .from("spot_photos")
    .select("id, storage_path, caption, uploaded_by")
    .or(
      spotKey
        ? `suggestion_id.eq.${id},spot_key.eq.${spotKey}`
        : `suggestion_id.eq.${id}`,
    );

  if (linkedPhotos && linkedPhotos.length > 0) {
    await adminClient
      .from("spot_photos")
      .update({
        status: "approved",
        reviewed_by: actor.id,
        reviewed_at: nowIso,
      })
      .in(
        "id",
        linkedPhotos.map((p) => p.id),
      );

    if (publishedCafeId) {
      const photoRows = linkedPhotos.map((p, index) => ({
        cafe_id: publishedCafeId,
        storage_path: p.storage_path,
        alt: p.caption || `${name} photo`,
        credit: "Community contributor",
        sort_order: index,
        created_by: p.uploaded_by ?? actor.id,
      }));
      await adminClient.from("cafe_photos").insert(photoRows);
    }
  }

  // Mark suggestion approved & link published cafe_id.
  const { error: approveUpdateErr } = await adminClient
    .from("suggestions")
    .update({
      status: "approved",
      cafe_id: publishedCafeId,
      admin_note: adminNote || null,
      reviewed_by: actor.id,
      reviewed_at: nowIso,
    })
    .eq("id", id);

  if (approveUpdateErr) {
    return NextResponse.json(
      { error: "Cafe published, but suggestion status update failed." },
      { status: 500 },
    );
  }

  // Increment contributor accepted_edits counter.
  if (suggestion.submitted_by) {
    const { data: subProfile } = await adminClient
      .from("profiles")
      .select("accepted_edits")
      .eq("id", suggestion.submitted_by)
      .maybeSingle();

    if (subProfile) {
      await adminClient
        .from("profiles")
        .update({ accepted_edits: Number(subProfile.accepted_edits ?? 0) + 1 })
        .eq("id", suggestion.submitted_by);
    }
  }

  revalidateCafeCatalog(publishedSlug);

  await writeAuditLog({
    adminClient,
    actorId: actor.id,
    action: "approve_suggestion",
    entity: "suggestion",
    entityId: id,
    before: { status: suggestion.status, cafe_id: suggestion.cafe_id },
    after: {
      status: "approved",
      cafe_id: publishedCafeId,
      slug: publishedSlug,
      admin_note: adminNote || null,
    },
  });

  return NextResponse.json({
    ok: true,
    status: "approved",
    cafeId: publishedCafeId,
    slug: publishedSlug,
  });
}
