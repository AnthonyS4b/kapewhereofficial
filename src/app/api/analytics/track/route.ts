import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { analyticsTrackSchema } from "@/lib/admin-validation";
import { getAdminClient } from "@/lib/supabase/admin";
import { getServerClient } from "@/lib/supabase/server";

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_EVENTS = 45;
const MAX_RATE_BUCKETS = 2000;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ipKey: string): boolean {
  const now = Date.now();
  const current = rateBuckets.get(ipKey);
  if (current && current.resetAt > now) {
    if (current.count >= RATE_MAX_EVENTS) return false;
    current.count += 1;
    return true;
  }

  if (current) {
    rateBuckets.delete(ipKey);
  }

  // O(1) bounded FIFO eviction so distinct keys can never grow unbounded or trigger O(N^2) scans.
  if (rateBuckets.size >= MAX_RATE_BUCKETS) {
    const oldestKey = rateBuckets.keys().next().value;
    if (oldestKey) rateBuckets.delete(oldestKey);
  }

  rateBuckets.set(ipKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
  return true;
}

export async function POST(request: Request) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    return NextResponse.json({ ok: false }, { status: 403 });
  }

  const adminClient = getAdminClient();
  if (!adminClient) {
    return NextResponse.json({ ok: false }, { status: 202 });
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  const ua = request.headers.get("user-agent") || "";

  // Rate-limit strictly by IP (never by User-Agent) so UA rotation cannot bypass limits.
  const ipHash = crypto
    .createHash("sha256")
    .update(ip)
    .digest("hex")
    .slice(0, 24);
  const sessionHash = crypto
    .createHash("sha256")
    .update(`${ip}:${ua.slice(0, 80)}`)
    .digest("hex")
    .slice(0, 24);

  if (!checkRateLimit(ipHash)) {
    return NextResponse.json({ ok: true }, { status: 202 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const parsed = analyticsTrackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid event." }, { status: 400 });
  }

  let userId: string | null = null;
  try {
    const authClient = await getServerClient();
    if (authClient) {
      const {
        data: { user },
      } = await authClient.auth.getUser();
      userId = user?.id ?? null;
    }
  } catch {
    // Anonymous telemetry is fine.
  }

  const ev = parsed.data;

  // Best-effort insert; ignores missing table (migration 0005) and invalid FK references.
  const { error: insertErr } = await adminClient
    .from("analytics_events")
    .insert({
      event_type: ev.eventType,
      cafe_id: ev.cafeId ?? null,
      spot_key: ev.spotKey ?? null,
      cafe_name: ev.cafeName ?? null,
      search_query: ev.searchQuery ?? null,
      location_label: ev.locationLabel ?? null,
      lat: ev.lat ?? null,
      lng: ev.lng ?? null,
      user_id: userId,
      session_hash: sessionHash,
    });

  if (
    insertErr &&
    insertErr.code !== "42P01" &&
    insertErr.code !== "PGRST205" &&
    insertErr.code !== "23503"
  ) {
    console.error("Analytics event insert error", insertErr);
  }

  return NextResponse.json({ ok: true }, { status: 202 });
}
