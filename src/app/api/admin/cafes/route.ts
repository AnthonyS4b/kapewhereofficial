import { NextResponse } from "next/server";
import {
  requireAdminApi,
  revalidateCafeCatalog,
  writeAuditLog,
} from "@/lib/admin-auth";
import { loadAdminCafes } from "@/lib/admin-data";
import { adminCafeSchema, slugifyCafeName } from "@/lib/admin-validation";
import { getWorkScore } from "@/lib/cafes";
import type { Cafe, PriceBand } from "@/lib/types";

function computeWorkScoreFromInput(input: {
  wifiMbps?: number | null;
  outletCoverage: "none" | "some" | "most";
  noiseLevel: "quiet" | "moderate" | "lively";
  laptopPolicy: "welcome" | "limited" | "discouraged";
  timeLimitMins?: number | null;
  minSpend?: number | null;
  priceBand: number;
  cheapestDrink?: number | null;
  avgDrink?: number | null;
  aircon: boolean;
  studentDiscount: boolean;
  gcash: boolean;
  seats: number;
}): number {
  const virtualCafe: Cafe = {
    id: "",
    slug: "",
    name: "",
    description: "",
    address: "",
    neighborhood: "",
    city: "",
    lat: 14.5547,
    lng: 121.0244,
    priceBand: Math.min(4, Math.max(1, input.priceBand)) as PriceBand,
    cheapestDrink: input.cheapestDrink ?? 140,
    avgDrink: input.avgDrink ?? 180,
    opensAt: "08:00",
    closesAt: "21:00",
    closedDays: [],
    wifiMbps: input.wifiMbps ?? null,
    outletCoverage: input.outletCoverage,
    noiseLevel: input.noiseLevel,
    aircon: input.aircon,
    laptopPolicy: input.laptopPolicy,
    timeLimitMins: input.timeLimitMins ?? null,
    minSpend: input.minSpend ?? null,
    studentDiscount: input.studentDiscount,
    gcash: input.gcash,
    seats: input.seats,
    tags: [],
    menuHighlights: [],
    commuteNote: "",
    toneFrom: "#f3d9b1",
    toneTo: "#d99a5b",
    verifiedAt: new Date().toISOString(),
    confirmations: 1,
  };
  return getWorkScore(virtualCafe).score;
}

export async function GET() {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  try {
    const cafes = await loadAdminCafes(guard.adminClient);
    return NextResponse.json(
      { cafes },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Admin cafes list error", error);
    return NextResponse.json(
      { error: "Could not load cafes." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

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
        error: "Please check the cafe fields.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const { adminClient, actor } = guard;
  const nowIso = new Date().toISOString();

  const desiredSlug = data.slug?.trim() || slugifyCafeName(data.name, data.city);
  const { data: existingSlugs } = await adminClient
    .from("cafes")
    .select("slug")
    .like("slug", `${desiredSlug}%`);
  const taken = new Set((existingSlugs ?? []).map((r) => r.slug));
  let uniqueSlug = desiredSlug;
  if (taken.has(uniqueSlug)) {
    let found = false;
    for (let i = 2; i < 100; i += 1) {
      if (!taken.has(`${desiredSlug}-${i}`)) {
        uniqueSlug = `${desiredSlug}-${i}`;
        found = true;
        break;
      }
    }
    if (!found) {
      uniqueSlug = `${desiredSlug}-${Date.now().toString(36)}`;
    }
  }

  const workScore = computeWorkScoreFromInput(data);

  const { data: created, error: insertErr } = await adminClient
    .from("cafes")
    .insert({
      slug: uniqueSlug,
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
      opens_at: data.is24h ? null : (data.opensAt ?? "08:00"),
      closes_at: data.is24h ? null : (data.closesAt ?? "21:00"),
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
      created_by: actor.id,
    })
    .select("id, slug, name, status")
    .single();

  if (insertErr || !created) {
    console.error("Admin cafe create error", insertErr);
    if (insertErr?.code === "23505") {
      return NextResponse.json(
        { error: "A café with that slug already exists. Choose a different slug." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Could not create café." },
      { status: 500 },
    );
  }

  const attrRows = [
    { key: "outlet_coverage", value: data.outletCoverage },
    { key: "noise_level", value: data.noiseLevel },
    { key: "aircon", value: data.aircon },
    { key: "laptop_policy", value: data.laptopPolicy },
    { key: "student_discount", value: data.studentDiscount },
    { key: "gcash", value: data.gcash },
    { key: "seats", value: data.seats },
    { key: "tags", value: data.tags },
    { key: "commute_note", value: data.commuteNote ?? "" },
    { key: "tone_from", value: data.toneFrom ?? "#f3d9b1" },
    { key: "tone_to", value: data.toneTo ?? "#d99a5b" },
    ...(data.wifiMbps !== null && data.wifiMbps !== undefined
      ? [{ key: "wifi_mbps", value: data.wifiMbps }]
      : []),
    ...(data.timeLimitMins !== null && data.timeLimitMins !== undefined
      ? [{ key: "time_limit_mins", value: data.timeLimitMins }]
      : []),
    ...(data.minSpend !== null && data.minSpend !== undefined
      ? [{ key: "min_spend", value: data.minSpend }]
      : []),
  ].map((entry) => ({
    cafe_id: created.id,
    key: entry.key,
    value: entry.value,
    confidence: 1.0,
    source: "field",
    last_verified_at: nowIso,
    verified_by: actor.id,
  }));

  const { error: attrErr } = await adminClient
    .from("cafe_attributes")
    .upsert(attrRows, { onConflict: "cafe_id,key" });

  if (attrErr) {
    console.error("Admin cafe create attribute upsert error", attrErr);
  }

  revalidateCafeCatalog(created.slug);

  await writeAuditLog({
    adminClient,
    actorId: actor.id,
    action: "create_cafe",
    entity: "cafe",
    entityId: created.id,
    before: null,
    after: { slug: created.slug, name: created.name, status: created.status },
  });

  return NextResponse.json({ ok: true, cafe: created }, { status: 201 });
}
