import { NextResponse } from "next/server";
import { publicReportSchema } from "@/lib/admin-validation";
import { getServerClient } from "@/lib/supabase/server";

const REPORT_WINDOW_MS = 10 * 60_000;
const REPORT_MAX_PER_WINDOW = 10;
const MAX_BUCKETS = 1000;
const reportBuckets = new Map<string, { count: number; resetAt: number }>();

function checkReportRateLimit(key: string): boolean {
  const now = Date.now();
  const current = reportBuckets.get(key);
  if (current && current.resetAt > now) {
    if (current.count >= REPORT_MAX_PER_WINDOW) return false;
    current.count += 1;
    return true;
  }
  if (current) reportBuckets.delete(key);
  if (reportBuckets.size >= MAX_BUCKETS) {
    const oldest = reportBuckets.keys().next().value;
    if (oldest) reportBuckets.delete(oldest);
  }
  reportBuckets.set(key, { count: 1, resetAt: now + REPORT_WINDOW_MS });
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
      { error: "Please sign in before reporting an issue with a café listing." },
      { status: 401 },
    );
  }

  if (!checkReportRateLimit(user.id)) {
    return NextResponse.json(
      { error: "Too many reports submitted recently. Please wait a few minutes." },
      { status: 429 },
    );
  }

  const { data: profile } = await authSupabase
    .from("profiles")
    .select("account_status")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.account_status === "suspended") {
    return NextResponse.json(
      { error: "Your account is currently suspended from submitting reports." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = publicReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check your report details and try again.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const { cafeId, spotKey, cafeName, category, description } = parsed.data;

  // Verify any provided cafeId references a published cafe (prevents draft UUID oracle & FK 500s).
  let verifiedCafeId: string | null = null;
  if (cafeId) {
    const { data: cafeRow, error: cafeErr } = await authSupabase
      .from("cafes")
      .select("id")
      .eq("id", cafeId)
      .eq("status", "published")
      .maybeSingle();

    if (cafeErr) {
      return NextResponse.json(
        { error: "Could not verify that café listing." },
        { status: 500 },
      );
    }

    if (!cafeRow) {
      return NextResponse.json(
        { error: "That café listing is no longer available." },
        { status: 400 },
      );
    }
    verifiedCafeId = cafeRow.id;
  }

  const { error } = await authSupabase.from("cafe_reports").insert({
    cafe_id: verifiedCafeId,
    spot_key: spotKey || null,
    cafe_name: cafeName,
    category,
    description,
    reported_by: user.id,
  });

  if (error) {
    console.error("Failed inserting cafe report", error);
    return NextResponse.json(
      { error: "Could not save your report. Please try again later." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
