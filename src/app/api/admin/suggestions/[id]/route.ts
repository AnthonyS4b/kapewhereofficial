import { NextResponse } from "next/server";
import {
  requireAdminApi,
  revalidateCafeCatalog,
  writeAuditLog,
} from "@/lib/admin-auth";
import { invalidateCafePhotoCache } from "@/lib/cafe-photo-cache";
import {
  SPOT_KEY_RE,
  adminSuggestionActionSchema,
  safeHttpUrl,
  slugifyCafeName,
} from "@/lib/admin-validation";
import { getWorkScore } from "@/lib/cafes";
import type {
  Cafe,
  LaptopPolicy,
  NoiseLevel,
  OutletCoverage,
} from "@/lib/types";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function computeWorkScoreFromSpecs(specs: {
  wifiMbps: number | null;
  outletCoverage: OutletCoverage;
  noiseLevel: NoiseLevel;
  laptopPolicy?: LaptopPolicy;
  timeLimitMins?: number | null;
  minSpend?: number | null;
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
    laptopPolicy: specs.laptopPolicy ?? "welcome",
    timeLimitMins: specs.timeLimitMins ?? null,
    minSpend: specs.minSpend ?? null,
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

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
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

  // Enforce strict state transitions: already-approved suggestions cannot be re-moderated.
  if (suggestion.status === "approved") {
    return NextResponse.json(
      {
        error:
          "This suggestion has already been approved and processed. Edit the café directly under Café Management instead.",
      },
      { status: 409 },
    );
  }

  const nowIso = new Date().toISOString();

  if (action === "reject" || action === "needs_info") {
    const nextStatus = action === "reject" ? "rejected" : "needs_info";
    const { data: updatedRow, error: updateError } = await adminClient
      .from("suggestions")
      .update({
        status: nextStatus,
        admin_note: adminNote || null,
        reviewed_by: actor.id,
        reviewed_at: nowIso,
      })
      .eq("id", id)
      .neq("status", "approved")
      .select("id")
      .maybeSingle();

    if (updateError) {
      return NextResponse.json(
        { error: "Could not update suggestion status." },
        { status: 500 },
      );
    }

    if (!updatedRow) {
      return NextResponse.json(
        { error: "This suggestion was already approved." },
        { status: 409 },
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

  // Action === "approve": only pending or needs_info suggestions can transition to approved.
  if (suggestion.status !== "pending" && suggestion.status !== "needs_info") {
    return NextResponse.json(
      { error: "Only pending or needs-info suggestions can be approved." },
      { status: 409 },
    );
  }

  const suggestionType = suggestion.type as
    | "new_cafe"
    | "edit"
    | "closed"
    | "duplicate";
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
    publishOverrides?.lat ?? asFiniteNumber(payload.lat);
  const rawLng =
    publishOverrides?.lng ?? asFiniteNumber(payload.lng);

  const rawWifi =
    publishOverrides?.wifiMbps !== undefined
      ? publishOverrides.wifiMbps
      : asFiniteNumber(payload.wifi_mbps);

  const payloadOutlet: OutletCoverage | null =
    payload.outlet_coverage === "none" ||
    payload.outlet_coverage === "some" ||
    payload.outlet_coverage === "most"
      ? payload.outlet_coverage
      : null;
  const payloadNoise: NoiseLevel | null =
    payload.noise_level === "quiet" ||
    payload.noise_level === "moderate" ||
    payload.noise_level === "lively"
      ? payload.noise_level
      : null;

  const effectiveOutlet: OutletCoverage =
    publishOverrides?.outletCoverage ?? payloadOutlet ?? "some";
  const effectiveNoise: NoiseLevel =
    publishOverrides?.noiseLevel ?? payloadNoise ?? "moderate";

  const payloadFacebookUrl = safeHttpUrl(payload.facebook_url);
  const facebookUrl =
    publishOverrides?.facebookUrl !== undefined
      ? publishOverrides.facebookUrl
      : payloadFacebookUrl;

  // Validate type-specific prerequisites BEFORE atomically claiming the suggestion.
  let existingTargetCafe: Record<string, unknown> | null = null;

  if (suggestionType === "edit" || suggestionType === "closed") {
    if (!suggestion.cafe_id) {
      return NextResponse.json(
        {
          error:
            suggestionType === "edit"
              ? "Target café for this edit no longer exists. Reject this suggestion or create a new listing under Café Management."
              : "Target café for this closure report no longer exists.",
        },
        { status: 409 },
      );
    }

    const { data: targetRow, error: targetErr } = await adminClient
      .from("cafes")
      .select("*")
      .eq("id", suggestion.cafe_id)
      .maybeSingle();

    if (targetErr) {
      return NextResponse.json(
        { error: "Could not load target café." },
        { status: 500 },
      );
    }
    if (!targetRow) {
      return NextResponse.json(
        { error: "Target café for this suggestion no longer exists." },
        { status: 404 },
      );
    }
    existingTargetCafe = targetRow as Record<string, unknown>;
  } else if (suggestionType === "new_cafe") {
    if (rawLat === null || rawLng === null) {
      return NextResponse.json(
        {
          error:
            "Coordinates (latitude and longitude) are required before publishing this café. Enter coordinates in the review drawer and approve again.",
        },
        { status: 400 },
      );
    }
    if (!name || !addressLine) {
      return NextResponse.json(
        { error: "Café name and street address are required to publish." },
        { status: 400 },
      );
    }
  }

  // Atomically claim the suggestion so concurrent/double clicks cannot create duplicate cafes.
  const { data: claimed, error: claimErr } = await adminClient
    .from("suggestions")
    .update({
      status: "approved",
      admin_note: adminNote || null,
      reviewed_by: actor.id,
      reviewed_at: nowIso,
    })
    .eq("id", id)
    .in("status", ["pending", "needs_info"])
    .select("id")
    .maybeSingle();

  if (claimErr) {
    console.error("Failed claiming suggestion for approval", claimErr);
    return NextResponse.json(
      { error: "Could not process suggestion approval." },
      { status: 500 },
    );
  }

  if (!claimed) {
    return NextResponse.json(
      { error: "This suggestion was already moderated." },
      { status: 409 },
    );
  }

  const rollbackClaim = async () => {
    await adminClient
      .from("suggestions")
      .update({
        status: suggestion.status,
        admin_note: suggestion.admin_note,
        reviewed_by: suggestion.reviewed_by,
        reviewed_at: suggestion.reviewed_at,
      })
      .eq("id", id);
  };

  let publishedCafeId: string | null = suggestion.cafe_id;
  let publishedSlug: string | null = null;
  let auditAction = "approve_suggestion";

  if (suggestionType === "edit" && existingTargetCafe) {
    const existingId = String(existingTargetCafe.id);
    const existingSlug = String(existingTargetCafe.slug);

    const cafePatch: Record<string, unknown> = {
      name: name || existingTargetCafe.name,
      address_line: addressLine || existingTargetCafe.address_line,
      city: city || existingTargetCafe.city,
      last_verified_at: nowIso,
      verified_by: actor.id,
      confirmations: Number(existingTargetCafe.confirmations ?? 0) + 1,
    };
    if (publishOverrides?.barangay !== undefined) {
      cafePatch.barangay = publishOverrides.barangay || null;
    }
    if (publishOverrides?.description !== undefined) {
      cafePatch.description =
        publishOverrides.description || existingTargetCafe.description;
    }
    if (rawLat !== null && rawLng !== null) {
      cafePatch.lat = rawLat;
      cafePatch.lng = rawLng;
    }
    if (publishOverrides?.is24h !== undefined) {
      cafePatch.is_24h = publishOverrides.is24h;
      if (publishOverrides.is24h) {
        cafePatch.opens_at = null;
        cafePatch.closes_at = null;
      }
    }
    if (!cafePatch.is_24h) {
      if (publishOverrides?.opensAt !== undefined) {
        cafePatch.opens_at = publishOverrides.opensAt;
      }
      if (publishOverrides?.closesAt !== undefined) {
        cafePatch.closes_at = publishOverrides.closesAt;
      }
    }
    if (publishOverrides?.priceBand !== undefined) {
      cafePatch.price_band = publishOverrides.priceBand;
    }
    if (publishOverrides?.facebookUrl !== undefined) {
      cafePatch.facebook_url = publishOverrides.facebookUrl;
    } else if (payloadFacebookUrl !== null) {
      cafePatch.facebook_url = payloadFacebookUrl;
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
        cafe_id: existingId,
        key: "wifi_mbps",
        value: rawWifi,
        confidence: 0.85,
        source: "community",
        last_verified_at: nowIso,
        verified_by: actor.id,
      });
    }
    if (publishOverrides?.outletCoverage !== undefined || payloadOutlet !== null) {
      attrUpserts.push({
        cafe_id: existingId,
        key: "outlet_coverage",
        value: publishOverrides?.outletCoverage ?? payloadOutlet,
        confidence: 0.85,
        source: "community",
        last_verified_at: nowIso,
        verified_by: actor.id,
      });
    }
    if (publishOverrides?.noiseLevel !== undefined || payloadNoise !== null) {
      attrUpserts.push({
        cafe_id: existingId,
        key: "noise_level",
        value: publishOverrides?.noiseLevel ?? payloadNoise,
        confidence: 0.85,
        source: "community",
        last_verified_at: nowIso,
        verified_by: actor.id,
      });
    }
    if (publishOverrides?.aircon !== undefined) {
      attrUpserts.push({
        cafe_id: existingId,
        key: "aircon",
        value: publishOverrides.aircon,
        confidence: 0.85,
        source: "community",
        last_verified_at: nowIso,
        verified_by: actor.id,
      });
    }

    if (attrUpserts.length > 0) {
      const { error: attrErr } = await adminClient
        .from("cafe_attributes")
        .upsert(attrUpserts, { onConflict: "cafe_id,key" });
      if (attrErr) {
        console.error("Failed upserting cafe attributes from edit", attrErr);
        await rollbackClaim();
        return NextResponse.json(
          { error: "Could not apply approved specs to café." },
          { status: 500 },
        );
      }
    }

    // Recalculate work_score using the cafe's merged attributes.
    const { data: currentAttrs } = await adminClient
      .from("cafe_attributes")
      .select("key, value")
      .eq("cafe_id", existingId)
      .in("key", [
        "wifi_mbps",
        "outlet_coverage",
        "noise_level",
        "laptop_policy",
        "time_limit_mins",
        "min_spend",
      ]);

    const attrLookup = new Map(
      (currentAttrs ?? []).map((row) => [row.key, row.value]),
    );
    const mergedOutlet = attrLookup.get("outlet_coverage");
    const mergedNoise = attrLookup.get("noise_level");
    const mergedPolicy = attrLookup.get("laptop_policy");

    cafePatch.work_score = computeWorkScoreFromSpecs({
      wifiMbps: asFiniteNumber(attrLookup.get("wifi_mbps")),
      outletCoverage:
        mergedOutlet === "none" ||
        mergedOutlet === "some" ||
        mergedOutlet === "most"
          ? mergedOutlet
          : "some",
      noiseLevel:
        mergedNoise === "quiet" ||
        mergedNoise === "moderate" ||
        mergedNoise === "lively"
          ? mergedNoise
          : "moderate",
      laptopPolicy:
        mergedPolicy === "welcome" ||
        mergedPolicy === "limited" ||
        mergedPolicy === "discouraged"
          ? mergedPolicy
          : "welcome",
      timeLimitMins: asFiniteNumber(attrLookup.get("time_limit_mins")),
      minSpend: asFiniteNumber(attrLookup.get("min_spend")),
    });

    const { error: cafeUpdateErr } = await adminClient
      .from("cafes")
      .update(cafePatch)
      .eq("id", existingId);

    if (cafeUpdateErr) {
      console.error("Failed updating cafe from edit suggestion", cafeUpdateErr);
      await rollbackClaim();
      return NextResponse.json(
        { error: "Could not apply approved edit to café." },
        { status: 500 },
      );
    }

    publishedCafeId = existingId;
    publishedSlug = existingSlug;
  } else if (suggestionType === "closed" && existingTargetCafe) {
    const existingId = String(existingTargetCafe.id);
    const existingSlug = String(existingTargetCafe.slug);

    const { error: closeErr } = await adminClient
      .from("cafes")
      .update({
        status: "closed",
        last_verified_at: nowIso,
        verified_by: actor.id,
      })
      .eq("id", existingId);

    if (closeErr) {
      console.error("Failed marking cafe closed from suggestion", closeErr);
      await rollbackClaim();
      return NextResponse.json(
        { error: "Could not mark target café as closed." },
        { status: 500 },
      );
    }

    publishedCafeId = existingId;
    publishedSlug = existingSlug;
    auditAction = "approve_closure_suggestion";
  } else if (suggestionType === "duplicate") {
    // Confirmed duplicate report: never publish a new cafe.
    publishedCafeId = suggestion.cafe_id;
    publishedSlug = null;
    auditAction = "confirm_duplicate_suggestion";
  } else if (suggestionType === "new_cafe") {
    const desiredSlug =
      publishOverrides?.slug?.trim() || slugifyCafeName(name, city);
    const uniqueSlug = await ensureUniqueSlug(adminClient, desiredSlug);
    const workScore = computeWorkScoreFromSpecs({
      wifiMbps: rawWifi,
      outletCoverage: effectiveOutlet,
      noiseLevel: effectiveNoise,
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
        facebook_url: facebookUrl ?? null,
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
      await rollbackClaim();
      return NextResponse.json(
        { error: "Could not publish new café listing." },
        { status: 500 },
      );
    }

    publishedCafeId = createdCafe.id;
    publishedSlug = createdCafe.slug;

    const attrs = [
      { key: "outlet_coverage", value: effectiveOutlet },
      { key: "noise_level", value: effectiveNoise },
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

    const { error: attrErr } = await adminClient
      .from("cafe_attributes")
      .upsert(attrs, { onConflict: "cafe_id,key" });
    if (attrErr) {
      console.error("Failed inserting initial cafe attributes", attrErr);
    }

    // Link the newly published cafe_id back onto the claimed suggestion.
    await adminClient
      .from("suggestions")
      .update({ cafe_id: publishedCafeId })
      .eq("id", id);
  }

  // Safely promote ONLY pending linked spot_photos (parameterized queries — never `.or()` string interpolation).
  if (
    (suggestionType === "new_cafe" || suggestionType === "edit") &&
    publishedCafeId
  ) {
    const rawSpotKey =
      typeof payload.spot_key === "string" ? payload.spot_key.trim() : "";
    const safeSpotKey =
      rawSpotKey && SPOT_KEY_RE.test(rawSpotKey) ? rawSpotKey : null;

    const [bySuggestionRes, bySpotKeyRes] = await Promise.all([
      adminClient
        .from("spot_photos")
        .select("id, storage_path, caption, uploaded_by")
        .eq("suggestion_id", id)
        .eq("status", "pending"),
      safeSpotKey
        ? adminClient
            .from("spot_photos")
            .select("id, storage_path, caption, uploaded_by")
            .eq("spot_key", safeSpotKey)
            .eq("status", "pending")
        : Promise.resolve({ data: [], error: null }),
    ]);

    const pendingById = new Map<
      string,
      {
        id: string;
        storage_path: string;
        caption: string | null;
        uploaded_by: string | null;
      }
    >();
    for (const row of bySuggestionRes.data ?? []) {
      pendingById.set(row.id, row);
    }
    for (const row of bySpotKeyRes.data ?? []) {
      pendingById.set(row.id, row);
    }

    const linkedPhotos = [...pendingById.values()];

    if (linkedPhotos.length > 0) {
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
        )
        .eq("status", "pending");

      const { data: existingCafePhotos } = await adminClient
        .from("cafe_photos")
        .select("storage_path, sort_order")
        .eq("cafe_id", publishedCafeId);

      const existingPaths = new Set(
        (existingCafePhotos ?? []).map((p) => p.storage_path),
      );
      let nextSortOrder = (existingCafePhotos ?? []).reduce(
        (max, p) => Math.max(max, Number(p.sort_order ?? 0)),
        -1,
      );

      const dedupedNewPhotos: Array<{
        cafe_id: string;
        storage_path: string;
        alt: string;
        credit: string;
        sort_order: number;
        created_by: string;
      }> = [];

      for (const p of linkedPhotos) {
        if (existingPaths.has(p.storage_path)) continue;
        existingPaths.add(p.storage_path);
        nextSortOrder += 1;
        dedupedNewPhotos.push({
          cafe_id: publishedCafeId,
          storage_path: p.storage_path,
          alt: p.caption || `${name || "Café"} photo`,
          credit: "Community contributor",
          sort_order: nextSortOrder,
          created_by: p.uploaded_by ?? actor.id,
        });
      }

      if (dedupedNewPhotos.length > 0) {
        await adminClient.from("cafe_photos").insert(dedupedNewPhotos);
      }
      invalidateCafePhotoCache(publishedCafeId);
      if (safeSpotKey) invalidateCafePhotoCache(safeSpotKey);
    }
  }

  // Increment contributor accepted_edits counter once.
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

  if (publishedSlug || suggestionType === "new_cafe" || suggestionType === "closed") {
    revalidateCafeCatalog(publishedSlug);
  }

  await writeAuditLog({
    adminClient,
    actorId: actor.id,
    action: auditAction,
    entity: "suggestion",
    entityId: id,
    before: { status: suggestion.status, cafe_id: suggestion.cafe_id },
    after: {
      status: "approved",
      type: suggestionType,
      cafe_id: publishedCafeId,
      slug: publishedSlug,
      admin_note: adminNote || null,
    },
  });

  return NextResponse.json({
    ok: true,
    status: "approved",
    type: suggestionType,
    cafeId: publishedCafeId,
    slug: publishedSlug,
  });
}
