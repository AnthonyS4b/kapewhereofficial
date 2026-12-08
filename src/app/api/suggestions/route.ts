import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase/server";
import { suggestionSchema } from "@/lib/validation";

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
        error: "Please check the form and try again.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const data = parsed.data;
  let cafeId: string | null = null;

  if (data.type === "edit" && data.cafeSlug) {
    const { data: cafe, error: cafeError } = await authSupabase
      .from("cafes")
      .select("id")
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

    cafeId = cafe.id;
  }

  const { error } = await authSupabase.from("suggestions").insert({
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
      wifi_mbps: data.wifiMbps ?? null,
      outlet_coverage: data.outletCoverage,
      noise_level: data.noiseLevel,
      notes: data.notes || null,
      submitter_name: data.submitterName || null,
      submitter_email: data.submitterEmail || null,
    },
    evidence_urls: data.evidenceUrl ? [data.evidenceUrl] : [],
    note: data.notes || null,
    status: "pending",
  });

  if (error) {
    console.error("Could not insert suggestion", error);
    return NextResponse.json(
      { error: "Could not save the suggestion. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, mode: "stored" });
}
