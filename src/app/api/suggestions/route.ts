import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase/server";
import { suggestionSchema } from "@/lib/validation";

<<<<<<< Updated upstream
const SUGGESTION_WINDOW_MS = 10 * 60_000;
const SUGGESTION_MAX_PER_WINDOW = 10;
const MAX_SUGGESTION_BUCKETS = 1000;
const suggestionBuckets = new Map<string, { count: number; resetAt: number }>();

function checkSuggestionRateLimit(userId: string): boolean {
  const now = Date.now();
  const current = suggestionBuckets.get(userId);
  if (current && current.resetAt > now) {
    if (current.count >= SUGGESTION_MAX_PER_WINDOW) return false;
    current.count += 1;
    return true;
  }
  if (current) suggestionBuckets.delete(userId);
  if (suggestionBuckets.size >= MAX_SUGGESTION_BUCKETS) {
    const oldest = suggestionBuckets.keys().next().value;
    if (oldest) suggestionBuckets.delete(oldest);
  }
  suggestionBuckets.set(userId, {
    count: 1,
    resetAt: now + SUGGESTION_WINDOW_MS,
  });
  return true;
=======
const DAILY_SUBMISSION_LIMIT = 10;

function normalizeText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeClosedDays(value: unknown): string {
  if (!Array.isArray(value)) return "";
  return [...value]
    .filter((d): d is string => typeof d === "string")
    .sort()
    .join(",");
>>>>>>> Stashed changes
}

export async function POST(request: Request) {
  const authSupabase = await getServerClient();
  if (!authSupabase) {
    return NextResponse.json(
      { error: "Authentication service is not configured." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await authSupabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Please sign in with Google before submitting a cafe suggestion." },
      { status: 401 },
    );
  }

  if (!checkSuggestionRateLimit(user.id)) {
    return NextResponse.json(
      { error: "You have submitted several suggestions recently. Please wait a few minutes." },
      { status: 429 },
    );
  }

  const { data: submitterProfile } = await authSupabase
    .from("profiles")
    .select("account_status")
    .eq("id", user.id)
    .maybeSingle();

  if (submitterProfile?.account_status === "suspended") {
    return NextResponse.json(
      { error: "Your account is currently suspended from submitting updates." },
      { status: 403 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = suggestionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check the highlighted fields and try again.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const data = parsed.data;

  // Ensure uploaded storage paths belong to the signed-in contributor.
  for (const photo of data.photos) {
    if (
      !photo.storagePath.startsWith(`${user.id}/`) ||
      photo.storagePath.includes("..") ||
      photo.storagePath.includes("\\")
    ) {
      return NextResponse.json(
        { error: "Invalid photo attachment." },
        { status: 400 },
      );
    }
  }

  // Enforce a lightweight 24-hour submission cap per user to curb spam.
  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: recentCount } = await authSupabase
    .from("suggestions")
    .select("id", { count: "exact", head: true })
    .eq("submitted_by", user.id)
    .gte("created_at", sinceIso);

  if ((recentCount ?? 0) >= DAILY_SUBMISSION_LIMIT) {
    return NextResponse.json(
      {
        error:
          "You reached the daily limit of 10 submissions. Please wait for moderators to review your pending updates.",
      },
      { status: 429 },
    );
  }

  let cafeId: string | null = null;

  if (data.type === "edit" && data.cafeSlug) {
    const { data: cafe, error: cafeError } = await authSupabase
      .from("cafes")
      .select(
        "id, name, address_line, city, facebook_url, opens_at, closes_at, is_24h, closed_days, cheapest_drink, wifi_mbps, outlet_coverage, noise_level, aircon, seats",
      )
      .eq("slug", data.cafeSlug)
      .eq("status", "published")
      .maybeSingle();

    if (cafeError) {
      console.error("Could not look up cafe for edit suggestion", cafeError);
      return NextResponse.json(
        { error: "Could not check that cafe. Please try again." },
        { status: 500 },
      );
    }

    if (!cafe) {
      return NextResponse.json(
        { error: "That cafe no longer exists. Try suggesting it as a new cafe." },
        { status: 400 },
      );
    }

    // Prevent submitting an untouched edit with no note or proof link.
    const normalizedWifi =
      data.wifiStatus === "none"
        ? 0
        : data.wifiStatus === "available"
          ? (data.wifiMbps ?? null)
          : null;
    const existingWifi =
      typeof cafe.wifi_mbps === "number"
        ? cafe.wifi_mbps
        : cafe.wifi_mbps !== null
          ? Number(cafe.wifi_mbps)
          : null;
    const existingOpen = normalizeText(cafe.opens_at).slice(0, 5);
    const existingClose = normalizeText(cafe.closes_at).slice(0, 5);
    const existingCheapest =
      cafe.cheapest_drink !== null ? Number(cafe.cheapest_drink) : null;

    const hasChange =
      data.cafeName !== normalizeText(cafe.name) ||
      data.address !== normalizeText(cafe.address_line) ||
      (data.city ?? "") !== normalizeText(cafe.city) ||
      (data.facebookUrl || "") !== normalizeText(cafe.facebook_url) ||
      normalizedWifi !== existingWifi ||
      (data.outletCoverage !== "unsure" &&
        data.outletCoverage !== cafe.outlet_coverage) ||
      (data.noiseLevel !== "unsure" &&
        data.noiseLevel !== cafe.noise_level) ||
      data.is24h !== Boolean(cafe.is_24h) ||
      (!data.is24h &&
        Boolean(data.opensAt) &&
        data.opensAt !== existingOpen) ||
      (!data.is24h &&
        Boolean(data.closesAt) &&
        data.closesAt !== existingClose) ||
      (data.closedDays.length > 0 &&
        normalizeClosedDays(data.closedDays) !==
          normalizeClosedDays(cafe.closed_days)) ||
      (data.cheapestDrink !== null &&
        data.cheapestDrink !== undefined &&
        data.cheapestDrink !== existingCheapest) ||
      (data.minSpend !== null && data.minSpend !== undefined) ||
      data.laptopPolicy !== "unsure" ||
      (data.timeLimitMins !== null && data.timeLimitMins !== undefined) ||
      (data.aircon !== null &&
        data.aircon !== undefined &&
        data.aircon !== cafe.aircon) ||
      (data.seats !== null &&
        data.seats !== undefined &&
        data.seats !== Number(cafe.seats)) ||
      Boolean(data.commuteNote) ||
      Boolean(data.notes) ||
      Boolean(data.evidenceUrl) ||
      data.photos.length > 0;

    if (!hasChange) {
      return NextResponse.json(
        {
          error:
            "No changes detected. Update at least one field or add a note for the reviewer.",
        },
        { status: 400 },
      );
    }

    // Prevent duplicate pending edits by the same user for the same cafe.
    const { data: existingPending } = await authSupabase
      .from("suggestions")
      .select("id")
      .eq("submitted_by", user.id)
      .eq("cafe_id", cafe.id)
      .eq("status", "pending")
      .limit(1)
      .maybeSingle();

    if (existingPending) {
      return NextResponse.json(
        {
          error:
            "You already have a pending correction for this cafe. Check My Account for review status.",
        },
        { status: 409 },
      );
    }

    cafeId = cafe.id;
  } else if (data.spotKey) {
    // Prevent duplicate pending upgrades by the same user for the same OSM pin.
    const { data: existingSpotPending } = await authSupabase
      .from("suggestions")
      .select("id")
      .eq("submitted_by", user.id)
      .eq("status", "pending")
      .contains("payload", { spot_key: data.spotKey })
      .limit(1)
      .maybeSingle();

    if (existingSpotPending) {
      return NextResponse.json(
        {
          error:
            "You already have a pending submission for this cafe. Check My Account for review status.",
        },
        { status: 409 },
      );
    }
  }

  const storedWifiMbps =
    data.wifiStatus === "none"
      ? 0
      : data.wifiStatus === "available"
        ? (data.wifiMbps ?? null)
        : null;

  const { data: insertedSuggestion, error } = await authSupabase
    .from("suggestions")
    .insert({
      type: data.type,
      cafe_id: cafeId,
      submitted_by: user.id,
      payload: {
        spot_key: data.spotKey || null,
        name: data.cafeName,
        address: data.address,
        city: data.city || null,
        lat: data.lat ?? null,
        lng: data.lng ?? null,
        facebook_url: data.facebookUrl || null,
        wifi_status: data.wifiStatus,
        wifi_mbps: storedWifiMbps,
        outlet_coverage: data.outletCoverage,
        noise_level: data.noiseLevel,
        opens_at: data.is24h ? null : data.opensAt || null,
        closes_at: data.is24h ? null : data.closesAt || null,
        is_24h: data.is24h,
        closed_days: data.closedDays,
        cheapest_drink: data.cheapestDrink ?? null,
        min_spend: data.minSpend ?? null,
        laptop_policy: data.laptopPolicy,
        time_limit_mins: data.timeLimitMins ?? null,
        aircon: data.aircon ?? null,
        seats: data.seats ?? null,
        commute_note: data.commuteNote || null,
        notes: data.notes || null,
        submitter_name: data.submitterName || null,
        submitter_email: data.submitterEmail || null,
      },
      evidence_urls: data.evidenceUrl ? [data.evidenceUrl] : [],
      note: data.notes || null,
      status: "pending",
    })
    .select("id")
    .single();

  if (error || !insertedSuggestion) {
    console.error("Could not insert suggestion", error);
    return NextResponse.json(
      { error: "Could not save the suggestion. Please try again." },
      { status: 500 },
    );
  }

  if (data.photos.length > 0) {
    const targetSpotKey =
      data.spotKey || cafeId || `suggestion:${insertedSuggestion.id}`;
    const photoRows = data.photos.map((photo) => ({
      spot_key: targetSpotKey,
      cafe_name: data.cafeName,
      storage_path: photo.storagePath,
      caption: photo.caption || null,
      status: "pending",
      uploaded_by: user.id,
      suggestion_id: insertedSuggestion.id,
    }));

    const { error: photoErr } = await authSupabase
      .from("spot_photos")
      .insert(photoRows);

    if (photoErr) {
      console.error("Could not insert spot_photos rows", photoErr);
    }
  }

  return NextResponse.json({ ok: true, mode: "stored" });
}
