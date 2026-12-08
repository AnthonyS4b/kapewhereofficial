import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { safeHttpUrl } from "@/lib/admin-validation";
import { buildStoragePhotoUrl } from "@/lib/cafe-photos";
import {
  findDuplicateMatches,
  type DuplicateCandidate,
  type DuplicateMatch,
} from "@/lib/duplicate-detection";

export type AnalyticsGranularity = "daily" | "weekly" | "monthly";

export interface ActivityBucket {
  key: string;
  label: string;
  views: number;
  searches: number;
  directions: number;
  registrations: number;
  suggestions: number;
  saves: number;
}

export interface PopularCafeStat {
  key: string;
  cafeId: string | null;
  slug: string | null;
  name: string;
  city: string;
  views: number;
  favorites: number;
  score: number;
}

export interface SearchedLocationStat {
  query: string;
  count: number;
  lastSearchedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string | null;
  actorName: string;
  actorEmail: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminOverviewData {
  kpis: {
    totalUsers: number;
    activeUsers: number;
    suspendedUsers: number;
    newUsers30d: number;
    totalCafes: number;
    publishedCafes: number;
    draftCafes: number;
    pendingSuggestions: number;
    openReports: number;
    totalFavorites: number;
    totalViews30d: number;
    totalSearches30d: number;
  };
  activitySeries: ActivityBucket[];
  topCafes: PopularCafeStat[];
  topLocations: SearchedLocationStat[];
  recentAudit: AuditLogEntry[];
  schemaWarnings: string[];
  generatedAt: string;
}

export interface AdminAnalyticsData {
  granularity: AnalyticsGranularity;
  generatedAt: string;
  totals: {
    views: number;
    searches: number;
    directions: number;
    registrations: number;
    suggestions: number;
    saves: number;
  };
  series: ActivityBucket[];
  popularCafes: PopularCafeStat[];
  searchedLocations: SearchedLocationStat[];
  cityBreakdown: Array<{ city: string; count: number; published: number }>;
  schemaWarnings: string[];
}

export interface AdminSuggestionTargetCafe {
  id: string;
  slug: string;
  name: string;
  description: string;
  addressLine: string;
  barangay: string;
  city: string;
  lat: number;
  lng: number;
  priceBand: number;
  opensAt: string | null;
  closesAt: string | null;
  is24h: boolean;
  facebookUrl: string | null;
  wifiMbps: number | null;
  outletCoverage: "none" | "some" | "most";
  noiseLevel: "quiet" | "moderate" | "lively";
}

export interface AdminSuggestionItem {
  id: string;
  type: "new_cafe" | "edit" | "closed" | "duplicate";
  status: "pending" | "needs_info" | "approved" | "rejected";
  cafeId: string | null;
  targetCafeSlug: string | null;
  targetCafeName: string | null;
  targetCafe: AdminSuggestionTargetCafe | null;
  name: string;
  address: string;
  city: string;
  spotKey: string | null;
  lat: number | null;
  lng: number | null;
  facebookUrl: string | null;
  wifiMbps: number | null;
  outletCoverage: string;
  noiseLevel: string;
  notes: string | null;
  evidenceUrls: string[];
  photos: Array<{
    id: string;
    url: string;
    storagePath: string;
    caption: string | null;
    status: string;
  }>;
  submitter: {
    id: string | null;
    name: string;
    email: string | null;
    avatarUrl: string | null;
    trustLevel: number;
    acceptedEdits: number;
  };
  reviewerName: string | null;
  reviewedAt: string | null;
  adminNote: string | null;
  createdAt: string;
  duplicates: DuplicateMatch[];
}

export interface AdminCafePhotoItem {
  id: string;
  source: "cafe_photos" | "spot_photos";
  storagePath: string;
  url: string;
  alt: string | null;
  credit: string | null;
  sortOrder: number;
  createdAt: string;
}

export interface AdminCafeItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  addressLine: string;
  barangay: string;
  city: string;
  province: string;
  lat: number;
  lng: number;
  priceBand: number;
  cheapestDrink: number | null;
  avgDrink: number | null;
  opensAt: string | null;
  closesAt: string | null;
  is24h: boolean;
  closedDays: string[];
  phone: string | null;
  facebookUrl: string | null;
  instagramUrl: string | null;
  status: "draft" | "published" | "temporarily_closed" | "closed" | "archived";
  workScore: number | null;
  lastVerifiedAt: string | null;
  confirmations: number;
  createdAt: string;
  updatedAt: string;
  wifiMbps: number | null;
  outletCoverage: "none" | "some" | "most";
  noiseLevel: "quiet" | "moderate" | "lively";
  aircon: boolean;
  laptopPolicy: "welcome" | "limited" | "discouraged";
  timeLimitMins: number | null;
  minSpend: number | null;
  studentDiscount: boolean;
  gcash: boolean;
  seats: number;
  tags: string[];
  commuteNote: string;
  toneFrom: string;
  toneTo: string;
  photos: AdminCafePhotoItem[];
  viewsCount: number;
  favoritesCount: number;
}

export interface AdminUserItem {
  id: string;
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
  role: "admin" | "contributor";
  accountStatus: "active" | "suspended";
  suspendedAt: string | null;
  suspendedReason: string | null;
  trustLevel: number;
  acceptedEdits: number;
  createdAt: string;
  lastSignInAt: string | null;
  suggestionsTotal: number;
  suggestionsPending: number;
  savedCount: number;
  recentSubmissions: Array<{
    id: string;
    type: string;
    cafeName: string;
    status: string;
    createdAt: string;
  }>;
}

export interface AdminReportItem {
  id: string;
  source: "cafe_report" | "suggestion_report";
  cafeId: string | null;
  cafeSlug: string | null;
  spotKey: string | null;
  cafeName: string;
  category: string;
  description: string;
  status: "open" | "investigating" | "resolved" | "dismissed";
  reporterName: string;
  reporterEmail: string | null;
  resolverName: string | null;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

function isMissingRelationOrColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST204" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.includes("does not exist")) ||
    Boolean(error.message?.includes("Could not find the table"))
  );
}

function manilaDateParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value ?? date.getUTCFullYear());
  const month = Number(parts.find((p) => p.type === "month")?.value ?? date.getUTCMonth() + 1);
  const day = Number(parts.find((p) => p.type === "day")?.value ?? date.getUTCDate());
  return { year, month, day };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function bucketKeyForDate(iso: string, granularity: AnalyticsGranularity): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const { year, month, day } = manilaDateParts(date);

  if (granularity === "daily") {
    return `${year}-${pad2(month)}-${pad2(day)}`;
  }

  if (granularity === "monthly") {
    return `${year}-${pad2(month)}`;
  }

  // Weekly: snap to Monday of the Manila calendar week.
  const utc = new Date(Date.UTC(year, month - 1, day));
  const dow = utc.getUTCDay(); // 0=Sun..6=Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  utc.setUTCDate(utc.getUTCDate() + offsetToMonday);
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`;
}

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;

function buildEmptyBuckets(granularity: AnalyticsGranularity): {
  buckets: ActivityBucket[];
  sinceIso: string;
  sinceMs: number;
} {
  const now = new Date();
  const { year, month, day } = manilaDateParts(now);
  const buckets: ActivityBucket[] = [];

  if (granularity === "daily") {
    const count = 30;
    const base = new Date(Date.UTC(year, month - 1, day));
    for (let i = count - 1; i >= 0; i -= 1) {
      const d = new Date(base);
      d.setUTCDate(d.getUTCDate() - i);
      const key = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      });
      buckets.push({
        key,
        label,
        views: 0,
        searches: 0,
        directions: 0,
        registrations: 0,
        suggestions: 0,
        saves: 0,
      });
    }
    // Exact Manila midnight (00:00+08:00) of the first bucket (today - 29 days).
    const firstDayUtc = Date.UTC(year, month - 1, day - (count - 1));
    const sinceMs = firstDayUtc - MANILA_OFFSET_MS;
    return { buckets, sinceIso: new Date(sinceMs).toISOString(), sinceMs };
  }

  if (granularity === "weekly") {
    const count = 12;
    const base = new Date(Date.UTC(year, month - 1, day));
    const dow = base.getUTCDay();
    base.setUTCDate(base.getUTCDate() + (dow === 0 ? -6 : 1 - dow));

    for (let i = count - 1; i >= 0; i -= 1) {
      const d = new Date(base);
      d.setUTCDate(d.getUTCDate() - i * 7);
      const key = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      });
      buckets.push({
        key,
        label,
        views: 0,
        searches: 0,
        directions: 0,
        registrations: 0,
        suggestions: 0,
        saves: 0,
      });
    }
    const firstWeek = new Date(base);
    firstWeek.setUTCDate(firstWeek.getUTCDate() - (count - 1) * 7);
    const sinceMs = firstWeek.getTime() - MANILA_OFFSET_MS;
    return { buckets, sinceIso: new Date(sinceMs).toISOString(), sinceMs };
  }

  // Monthly (12 months)
  const count = 12;
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(year, month - 1 - i, 1));
    const key = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    });
    buckets.push({
      key,
      label,
      views: 0,
      searches: 0,
      directions: 0,
      registrations: 0,
      suggestions: 0,
      saves: 0,
    });
  }
  const firstMonthUtc = Date.UTC(year, month - 1 - (count - 1), 1);
  const sinceMs = firstMonthUtc - MANILA_OFFSET_MS;
  return { buckets, sinceIso: new Date(sinceMs).toISOString(), sinceMs };
}

const POSTGREST_PAGE_SIZE = 1000;

async function fetchAllRows<T>(
  fetchPage: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: T[] | null;
    error: { code?: string; message?: string } | null;
  }>,
  maxRows = 25000,
): Promise<{
  data: T[];
  error: { code?: string; message?: string } | null;
}> {
  const all: T[] = [];
  for (let offset = 0; offset < maxRows; offset += POSTGREST_PAGE_SIZE) {
    const end = Math.min(offset + POSTGREST_PAGE_SIZE - 1, maxRows - 1);
    const { data, error } = await fetchPage(offset, end);
    if (error) {
      return { data: all, error };
    }
    const batch = data ?? [];
    all.push(...batch);
    if (batch.length < POSTGREST_PAGE_SIZE) {
      break;
    }
  }
  return { data: all, error: null };
}

async function fetchAllAuthUsers(adminClient: SupabaseClient) {
  const users: Array<{
    id: string;
    email?: string;
    last_sign_in_at?: string;
    banned_until?: string | null;
  }> = [];
  for (let page = 1; page <= 50; page += 1) {
    try {
      const res = await adminClient.auth.admin.listUsers({
        page,
        perPage: POSTGREST_PAGE_SIZE,
      });
      if (res.error) break;
      const batch = res.data?.users ?? [];
      users.push(...batch);
      if (batch.length < POSTGREST_PAGE_SIZE) break;
    } catch {
      break;
    }
  }
  return users;
}

interface ProfileRow {
  id: string;
  display_name: string | null;
  email: string | null;
  avatar_url: string | null;
  role: string | null;
  account_status: string;
  suspended_at: string | null;
  suspended_reason: string | null;
  trust_level: number | null;
  accepted_edits: number | null;
  created_at: string;
}

async function safeSelectProfiles(adminClient: SupabaseClient): Promise<{
  rows: ProfileRow[];
  missingMigration: boolean;
}> {
  const full = await fetchAllRows<ProfileRow>((from, to) =>
    adminClient
      .from("profiles")
      .select(
        "id, display_name, email, avatar_url, role, account_status, suspended_at, suspended_reason, trust_level, accepted_edits, created_at",
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to),
  );

  if (!full.error) {
    return { rows: full.data, missingMigration: false };
  }

  if (isMissingRelationOrColumn(full.error)) {
    const fallback = await fetchAllRows<
      Omit<ProfileRow, "email" | "account_status" | "suspended_at" | "suspended_reason">
    >((from, to) =>
      adminClient
        .from("profiles")
        .select("id, display_name, avatar_url, role, trust_level, accepted_edits, created_at")
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to),
    );
    return {
      rows: fallback.data.map((row) => ({
        ...row,
        email: null,
        account_status: "active",
        suspended_at: null,
        suspended_reason: null,
      })),
      missingMigration: true,
    };
  }

  return { rows: [], missingMigration: false };
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export async function loadAdminAnalyticsData(
  adminClient: SupabaseClient,
  granularity: AnalyticsGranularity = "daily",
): Promise<AdminAnalyticsData> {
  const schemaWarnings: string[] = [];
  const generatedAt = new Date().toISOString();
  const { buckets, sinceIso, sinceMs } = buildEmptyBuckets(granularity);
  const bucketMap = new Map(buckets.map((b) => [b.key, b]));

  const [eventsRes, profilesRes, suggestionsRes, savedRes, cafesRes] =
    await Promise.all([
      fetchAllRows<{
        event_type: string;
        cafe_id: string | null;
        spot_key: string | null;
        cafe_name: string | null;
        search_query: string | null;
        location_label: string | null;
        created_at: string;
      }>(
        (from, to) =>
          adminClient
            .from("analytics_events")
            .select(
              "event_type, cafe_id, spot_key, cafe_name, search_query, location_label, created_at",
            )
            .gte("created_at", sinceIso)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .range(from, to),
        50000,
      ),
      fetchAllRows<{ id: string; created_at: string }>((from, to) =>
        adminClient
          .from("profiles")
          .select("id, created_at")
          .gte("created_at", sinceIso)
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllRows<{ id: string; created_at: string }>((from, to) =>
        adminClient
          .from("suggestions")
          .select("id, created_at")
          .gte("created_at", sinceIso)
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllRows<{
        spot_key: string;
        kind: string;
        slug: string | null;
        name: string | null;
        city: string | null;
        saved_at: string;
      }>(
        (from, to) =>
          adminClient
            .from("saved_spots")
            .select("spot_key, kind, slug, name, city, saved_at")
            .order("saved_at", { ascending: false })
            .order("user_id", { ascending: true })
            .order("spot_key", { ascending: true })
            .range(from, to),
        50000,
      ),
      fetchAllRows<{
        id: string;
        slug: string;
        name: string;
        city: string;
        status: string;
      }>((from, to) =>
        adminClient
          .from("cafes")
          .select("id, slug, name, city, status")
          .order("id", { ascending: true })
          .range(from, to),
      ),
    ]);

  if (isMissingRelationOrColumn(eventsRes.error)) {
    schemaWarnings.push(
      "Run migration supabase/migrations/0005_admin_dashboard.sql to enable real-time view & search analytics tracking.",
    );
  }

  const events = eventsRes.error ? [] : (eventsRes.data ?? []);
  const profiles = profilesRes.error ? [] : (profilesRes.data ?? []);
  const suggestions = suggestionsRes.error ? [] : (suggestionsRes.data ?? []);
  const savedSpots = savedRes.error ? [] : (savedRes.data ?? []);
  if (cafesRes.error) {
    console.error("Failed loading admin cafes", cafesRes.error);
    throw new Error("Could not load cafes.");
  }

  const cafes = cafesRes.data;

  const cafeById = new Map(cafes.map((c) => [c.id, c]));

  const totals = {
    views: 0,
    searches: 0,
    directions: 0,
    registrations: 0,
    suggestions: 0,
    saves: 0,
  };

  const popularMap = new Map<string, PopularCafeStat>();
  const locationMap = new Map<string, SearchedLocationStat>();

  const ensurePopular = (
    key: string,
    info: { cafeId: string | null; slug: string | null; name: string; city: string },
  ) => {
    const existing = popularMap.get(key);
    if (existing) return existing;
    const entry: PopularCafeStat = {
      key,
      cafeId: info.cafeId,
      slug: info.slug,
      name: info.name,
      city: info.city,
      views: 0,
      favorites: 0,
      score: 0,
    };
    popularMap.set(key, entry);
    return entry;
  };

  for (const ev of events) {
    const bKey = bucketKeyForDate(ev.created_at, granularity);
    const bucket = bKey ? bucketMap.get(bKey) : undefined;
    if (!bucket) continue;

    if (ev.event_type === "cafe_view") {
      totals.views += 1;
      bucket.views += 1;

      const cafe = ev.cafe_id ? cafeById.get(ev.cafe_id) : undefined;
      const key = cafe
        ? `cafe:${cafe.id}`
        : ev.spot_key
          ? `spot:${ev.spot_key}`
          : ev.cafe_name
            ? `name:${ev.cafe_name.toLowerCase()}`
            : null;
      if (key) {
        const entry = ensurePopular(key, {
          cafeId: cafe?.id ?? ev.cafe_id ?? null,
          slug: cafe?.slug ?? null,
          name: cafe?.name ?? ev.cafe_name ?? ev.spot_key ?? "Unknown cafe",
          city: cafe?.city ?? ev.location_label ?? "",
        });
        entry.views += 1;
      }
    } else if (ev.event_type === "location_search") {
      totals.searches += 1;
      bucket.searches += 1;

      const rawLabel = (ev.location_label || ev.search_query || "").trim();
      if (rawLabel) {
        const normKey = rawLabel.toLowerCase();
        const existing = locationMap.get(normKey);
        if (existing) {
          existing.count += 1;
          if (Date.parse(ev.created_at) > Date.parse(existing.lastSearchedAt)) {
            existing.lastSearchedAt = ev.created_at;
          }
        } else {
          locationMap.set(normKey, {
            query: rawLabel,
            count: 1,
            lastSearchedAt: ev.created_at,
          });
        }
      }
    } else if (ev.event_type === "directions_request") {
      totals.directions += 1;
      bucket.directions += 1;
    }
  }

  for (const row of profiles) {
    const bKey = bucketKeyForDate(row.created_at, granularity);
    const bucket = bKey ? bucketMap.get(bKey) : undefined;
    if (!bucket) continue;
    totals.registrations += 1;
    bucket.registrations += 1;
  }

  for (const row of suggestions) {
    const bKey = bucketKeyForDate(row.created_at, granularity);
    const bucket = bKey ? bucketMap.get(bKey) : undefined;
    if (!bucket) continue;
    totals.suggestions += 1;
    bucket.suggestions += 1;
  }

  for (const row of savedSpots) {
    const savedAtMs = Date.parse(row.saved_at);
    if (Number.isFinite(savedAtMs) && savedAtMs >= sinceMs) {
      const bKey = bucketKeyForDate(row.saved_at, granularity);
      const bucket = bKey ? bucketMap.get(bKey) : undefined;
      if (bucket) {
        totals.saves += 1;
        bucket.saves += 1;
      }
    }

    const cafe = cafeById.get(row.spot_key);
    const key = cafe ? `cafe:${cafe.id}` : `spot:${row.spot_key}`;
    const entry = ensurePopular(key, {
      cafeId: cafe?.id ?? null,
      slug: cafe?.slug ?? row.slug ?? null,
      name: cafe?.name ?? row.name ?? "Saved cafe",
      city: cafe?.city ?? row.city ?? "",
    });
    entry.favorites += 1;
  }

  const popularCafes = [...popularMap.values()]
    .map((item) => ({ ...item, score: item.views + item.favorites * 3 }))
    .sort((a, b) => b.score - a.score || b.favorites - a.favorites || b.views - a.views)
    .slice(0, 20);

  const searchedLocations = [...locationMap.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  const cityMap = new Map<string, { city: string; count: number; published: number }>();
  for (const cafe of cafes) {
    const city = (cafe.city || "Unspecified").trim();
    const existing = cityMap.get(city) ?? { city, count: 0, published: 0 };
    existing.count += 1;
    if (cafe.status === "published") existing.published += 1;
    cityMap.set(city, existing);
  }
  const cityBreakdown = [...cityMap.values()]
    .sort((a, b) => b.published - a.published || b.count - a.count)
    .slice(0, 12);

  return {
    granularity,
    generatedAt,
    totals,
    series: buckets,
    popularCafes,
    searchedLocations,
    cityBreakdown,
    schemaWarnings,
  };
}

export async function loadAdminOverviewData(
  adminClient: SupabaseClient,
): Promise<AdminOverviewData> {
  const schemaWarnings: string[] = [];
  const nowMs = Date.now();
  const generatedAt = new Date(nowMs).toISOString();
  const thirtyDaysAgoMs = nowMs - 30 * 24 * 60 * 60 * 1000;

  const [
    profilesInfo,
    authUsers,
    cafesRes,
    pendingSuggestionsRes,
    openReportsRes,
    openSuggestionReportsRes,
    savedCountRes,
    auditRes,
    analytics,
  ] = await Promise.all([
    safeSelectProfiles(adminClient),
    fetchAllAuthUsers(adminClient),
    fetchAllRows<{ id: string; status: string }>((from, to) =>
      adminClient
        .from("cafes")
        .select("id, status")
        .order("id", { ascending: true })
        .range(from, to),
    ),
    adminClient
      .from("suggestions")
      .select("id", { count: "exact", head: true })
      .in("status", ["pending", "needs_info"]),
    adminClient
      .from("cafe_reports")
      .select("id", { count: "exact", head: true })
      .in("status", ["open", "investigating"]),
    adminClient
      .from("suggestions")
      .select("id", { count: "exact", head: true })
      .in("type", ["edit", "closed", "duplicate"])
      .in("status", ["pending", "needs_info"]),
    adminClient.from("saved_spots").select("spot_key", { count: "exact", head: true }),
    adminClient
      .from("audit_log")
      .select("id, actor_id, action, entity, entity_id, before, after, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
    loadAdminAnalyticsData(adminClient, "daily"),
  ]);

  if (profilesInfo.missingMigration) {
    schemaWarnings.push(
      "Profile suspension & email columns require supabase/migrations/0005_admin_dashboard.sql.",
    );
  }
  if (isMissingRelationOrColumn(openReportsRes.error)) {
    schemaWarnings.push(
      "Structured reports table (`cafe_reports`) requires supabase/migrations/0005_admin_dashboard.sql.",
    );
  }
  for (const w of analytics.schemaWarnings) {
    if (!schemaWarnings.includes(w)) schemaWarnings.push(w);
  }

  const profileRows = profilesInfo.rows;
  const profileById = new Map(profileRows.map((p) => [p.id, p]));
  const authById = new Map(authUsers.map((u) => [u.id, u]));
  const totalUsers = profileRows.length;
  const suspendedUsers = profileRows.filter((p) => {
    const bannedUntil = authById.get(p.id)?.banned_until;
    const isBannedInAuth = Boolean(
      bannedUntil && Date.parse(bannedUntil) > nowMs,
    );
    return p.account_status === "suspended" || isBannedInAuth;
  }).length;
  const activeUsers = totalUsers - suspendedUsers;
  const newUsers30d = profileRows.filter((p) => {
    const ts = Date.parse(p.created_at);
    return Number.isFinite(ts) && ts >= thirtyDaysAgoMs;
  }).length;

  const cafeRows = cafesRes.error ? [] : (cafesRes.data ?? []);
  const publishedCafes = cafeRows.filter((c) => c.status === "published").length;
  const draftCafes = cafeRows.filter((c) => c.status === "draft").length;

  const recentAudit: AuditLogEntry[] = (auditRes.error ? [] : (auditRes.data ?? [])).map(
    (row) => {
      const actor = row.actor_id ? profileById.get(row.actor_id) : undefined;
      return {
        id: row.id,
        actorId: row.actor_id,
        actorName: actor?.display_name || "Developer",
        actorEmail: actor?.email ?? null,
        action: row.action,
        entity: row.entity,
        entityId: row.entity_id,
        before: (row.before as Record<string, unknown> | null) ?? null,
        after: (row.after as Record<string, unknown> | null) ?? null,
        createdAt: row.created_at,
      };
    },
  );

  return {
    kpis: {
      totalUsers,
      activeUsers,
      suspendedUsers,
      newUsers30d,
      totalCafes: cafeRows.length,
      publishedCafes,
      draftCafes,
      pendingSuggestions: pendingSuggestionsRes.count ?? 0,
      openReports:
        (openReportsRes.error ? 0 : (openReportsRes.count ?? 0)) +
        (openSuggestionReportsRes.error
          ? 0
          : (openSuggestionReportsRes.count ?? 0)),
      totalFavorites: savedCountRes.count ?? 0,
      totalViews30d: analytics.totals.views,
      totalSearches30d: analytics.totals.searches,
    },
    activitySeries: analytics.series,
    topCafes: analytics.popularCafes.slice(0, 8),
    topLocations: analytics.searchedLocations.slice(0, 8),
    recentAudit,
    schemaWarnings,
    generatedAt,
  };
}

export async function loadAdminSuggestions(
  adminClient: SupabaseClient,
): Promise<AdminSuggestionItem[]> {
  const [suggestionsRes, cafesRes, attrsRes, profilesInfo, spotPhotosRes] =
    await Promise.all([
      fetchAllRows<{
        id: string;
        type: string;
        cafe_id: string | null;
        payload: Record<string, unknown> | null;
        evidence_urls: string[] | null;
        note: string | null;
        status: string;
        submitted_by: string | null;
        reviewed_by: string | null;
        reviewed_at: string | null;
        admin_note: string | null;
        created_at: string;
      }>((from, to) =>
        adminClient
          .from("suggestions")
          .select(
            "id, type, cafe_id, payload, evidence_urls, note, status, submitted_by, reviewed_by, reviewed_at, admin_note, created_at",
          )
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllRows<{
        id: string;
        slug: string;
        name: string;
        description: string | null;
        address_line: string | null;
        barangay: string | null;
        city: string | null;
        lat: number;
        lng: number;
        price_band: number | null;
        opens_at: string | null;
        closes_at: string | null;
        is_24h: boolean | null;
        facebook_url: string | null;
        status: string;
      }>((from, to) =>
        adminClient
          .from("cafes")
          .select(
            "id, slug, name, description, address_line, barangay, city, lat, lng, price_band, opens_at, closes_at, is_24h, facebook_url, status",
          )
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllRows<{ cafe_id: string; key: string; value: unknown }>((from, to) =>
        adminClient
          .from("cafe_attributes")
          .select("cafe_id, key, value")
          .in("key", ["wifi_mbps", "outlet_coverage", "noise_level"])
          .order("cafe_id", { ascending: true })
          .order("key", { ascending: true })
          .range(from, to),
      ),
      safeSelectProfiles(adminClient),
      fetchAllRows<{
        id: string;
        spot_key: string;
        storage_path: string;
        caption: string | null;
        status: string;
        suggestion_id: string | null;
      }>((from, to) =>
        adminClient
          .from("spot_photos")
          .select("id, spot_key, storage_path, caption, status, suggestion_id")
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(from, to),
      ),
    ]);

  if (suggestionsRes.error) {
    console.error("Failed loading admin suggestions", suggestionsRes.error);
    throw new Error("Could not load suggestions.");
  }

  const suggestions = suggestionsRes.data;
  const cafes = cafesRes.error ? [] : cafesRes.data;
  const profileById = new Map(profilesInfo.rows.map((p) => [p.id, p]));
  const cafeById = new Map(cafes.map((c) => [c.id, c]));
  const spotPhotos = spotPhotosRes.error ? [] : spotPhotosRes.data;

  const attrMap = new Map<string, Map<string, unknown>>();
  for (const row of attrsRes.error ? [] : attrsRes.data) {
    let map = attrMap.get(row.cafe_id);
    if (!map) {
      map = new Map();
      attrMap.set(row.cafe_id, map);
    }
    map.set(row.key, row.value);
  }

  const candidates: DuplicateCandidate[] = [
    ...cafes.map((cafe) => ({
      id: cafe.id,
      kind: "cafe" as const,
      name: cafe.name,
      address: cafe.address_line ?? "",
      city: cafe.city ?? "",
      status: cafe.status,
      slug: cafe.slug,
      lat: asNumber(cafe.lat),
      lng: asNumber(cafe.lng),
      spotKey: null,
    })),
    ...suggestions
      .filter((s) => s.status === "pending" || s.status === "needs_info")
      .map((s) => {
        const p = (s.payload ?? {}) as Record<string, unknown>;
        return {
          id: s.id,
          kind: "suggestion" as const,
          name: asString(p.name, "Unnamed cafe"),
          address: asString(p.address, ""),
          city: asString(p.city, ""),
          status: s.status,
          slug: null,
          lat: asNumber(p.lat),
          lng: asNumber(p.lng),
          spotKey: asString(p.spot_key) || null,
        };
      }),
  ];

  return suggestions.map((row) => {
    const payload = (row.payload ?? {}) as Record<string, unknown>;
    const name = asString(payload.name, "Unnamed cafe");
    const address = asString(payload.address, "");
    const city = asString(payload.city, "");
    const spotKey = asString(payload.spot_key) || null;
    const lat = asNumber(payload.lat);
    const lng = asNumber(payload.lng);

    const submitterProfile = row.submitted_by
      ? profileById.get(row.submitted_by)
      : undefined;
    const reviewerProfile = row.reviewed_by
      ? profileById.get(row.reviewed_by)
      : undefined;
    const targetCafe = row.cafe_id ? cafeById.get(row.cafe_id) : undefined;

    const linkedPhotos = spotPhotos
      .filter(
        (ph) =>
          ph.suggestion_id === row.id ||
          (spotKey && ph.spot_key === spotKey),
      )
      .flatMap((ph) => {
        const url = buildStoragePhotoUrl(ph.storage_path);
        if (!url) return [];
        return [
          {
            id: ph.id,
            url,
            storagePath: ph.storage_path,
            caption: ph.caption ?? null,
            status: ph.status,
          },
        ];
      });

    const duplicates = findDuplicateMatches(
      {
        id: row.id,
        name,
        address,
        city,
        lat,
        lng,
        spotKey,
        cafeId: row.cafe_id,
      },
      candidates,
    );

    const targetAttrs = targetCafe ? attrMap.get(targetCafe.id) : undefined;
    const targetOutlet = asString(targetAttrs?.get("outlet_coverage"), "some");
    const targetNoise = asString(targetAttrs?.get("noise_level"), "moderate");
    const targetCafeSnapshot: AdminSuggestionTargetCafe | null = targetCafe
      ? {
          id: targetCafe.id,
          slug: targetCafe.slug,
          name: targetCafe.name,
          description: targetCafe.description ?? "",
          addressLine: targetCafe.address_line ?? "",
          barangay: targetCafe.barangay ?? "",
          city: targetCafe.city ?? "",
          lat: Number(targetCafe.lat),
          lng: Number(targetCafe.lng),
          priceBand: Number(targetCafe.price_band ?? 2),
          opensAt: targetCafe.opens_at
            ? String(targetCafe.opens_at).slice(0, 5)
            : null,
          closesAt: targetCafe.closes_at
            ? String(targetCafe.closes_at).slice(0, 5)
            : null,
          is24h: Boolean(targetCafe.is_24h),
          facebookUrl: safeHttpUrl(targetCafe.facebook_url),
          wifiMbps: asNumber(targetAttrs?.get("wifi_mbps")),
          outletCoverage:
            targetOutlet === "none" ||
            targetOutlet === "some" ||
            targetOutlet === "most"
              ? targetOutlet
              : "some",
          noiseLevel:
            targetNoise === "quiet" ||
            targetNoise === "moderate" ||
            targetNoise === "lively"
              ? targetNoise
              : "moderate",
        }
      : null;

    const safeEvidenceUrls = Array.isArray(row.evidence_urls)
      ? row.evidence_urls
          .map((u) => safeHttpUrl(u))
          .filter((u): u is string => u !== null)
      : [];

    return {
      id: row.id,
      type: row.type as AdminSuggestionItem["type"],
      status: row.status as AdminSuggestionItem["status"],
      cafeId: row.cafe_id,
      targetCafeSlug: targetCafe?.slug ?? null,
      targetCafeName: targetCafe?.name ?? null,
      targetCafe: targetCafeSnapshot,
      name,
      address,
      city,
      spotKey,
      lat,
      lng,
      facebookUrl: safeHttpUrl(payload.facebook_url),
      wifiMbps: asNumber(payload.wifi_mbps),
      outletCoverage: asString(payload.outlet_coverage, "unsure"),
      noiseLevel: asString(payload.noise_level, "unsure"),
      notes: row.note ?? (asString(payload.notes) || null),
      evidenceUrls: safeEvidenceUrls,
      photos: linkedPhotos,
      submitter: {
        id: row.submitted_by,
        name:
          asString(payload.submitter_name) ||
          submitterProfile?.display_name ||
          "Community contributor",
        email:
          asString(payload.submitter_email) ||
          submitterProfile?.email ||
          null,
        avatarUrl: submitterProfile?.avatar_url ?? null,
        trustLevel: submitterProfile?.trust_level ?? 0,
        acceptedEdits: submitterProfile?.accepted_edits ?? 0,
      },
      reviewerName: reviewerProfile?.display_name ?? null,
      reviewedAt: row.reviewed_at ?? null,
      adminNote: row.admin_note ?? null,
      createdAt: row.created_at,
      duplicates,
    };
  });
}

interface CafeTableRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  address_line: string | null;
  barangay: string | null;
  city: string | null;
  province: string | null;
  lat: number | string;
  lng: number | string;
  price_band: number | null;
  cheapest_drink: number | string | null;
  avg_drink: number | string | null;
  opens_at: string | null;
  closes_at: string | null;
  is_24h: boolean | null;
  closed_days: string[] | null;
  phone: string | null;
  facebook_url: string | null;
  instagram_url: string | null;
  status: AdminCafeItem["status"];
  work_score: number | string | null;
  last_verified_at: string | null;
  confirmations: number | null;
  created_at: string;
  updated_at: string;
}

export async function loadAdminCafes(
  adminClient: SupabaseClient,
): Promise<AdminCafeItem[]> {
  const [cafesRes, attrsRes, cafePhotosRes, spotPhotosRes, savedRes, viewsRes] =
    await Promise.all([
      fetchAllRows<CafeTableRow>((from, to) =>
        adminClient
          .from("cafes")
          .select("*")
          .order("updated_at", { ascending: false })
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllRows<{ cafe_id: string; key: string; value: unknown }>(
        (from, to) =>
          adminClient
            .from("cafe_attributes")
            .select("cafe_id, key, value")
            .order("cafe_id", { ascending: true })
            .order("key", { ascending: true })
            .range(from, to),
        50000,
      ),
      fetchAllRows<{
        id: string;
        cafe_id: string;
        storage_path: string;
        alt: string | null;
        credit: string | null;
        sort_order: number | null;
        created_at: string;
      }>((from, to) =>
        adminClient
          .from("cafe_photos")
          .select("id, cafe_id, storage_path, alt, credit, sort_order, created_at")
          .order("sort_order", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllRows<{
        id: string;
        spot_key: string;
        storage_path: string;
        caption: string | null;
        status: string;
        created_at: string;
      }>((from, to) =>
        adminClient
          .from("spot_photos")
          .select("id, spot_key, storage_path, caption, status, created_at")
          .eq("status", "approved")
          .order("id", { ascending: true })
          .range(from, to),
      ),
      fetchAllRows<{ spot_key: string }>(
        (from, to) =>
          adminClient
            .from("saved_spots")
            .select("spot_key")
            .order("user_id", { ascending: true })
            .order("spot_key", { ascending: true })
            .range(from, to),
        50000,
      ),
      fetchAllRows<{ cafe_id: string | null }>(
        (from, to) =>
          adminClient
            .from("analytics_events")
            .select("cafe_id")
            .eq("event_type", "cafe_view")
            .not("cafe_id", "is", null)
            .order("id", { ascending: true })
            .range(from, to),
        50000,
      ),
    ]);

  if (cafesRes.error) {
    console.error("Failed loading admin cafes", cafesRes.error);
    throw new Error("Could not load cafes.");
  }

  const cafes = cafesRes.data;
  const attrMap = new Map<string, Map<string, unknown>>();
  for (const row of attrsRes.error ? [] : (attrsRes.data ?? [])) {
    let map = attrMap.get(row.cafe_id);
    if (!map) {
      map = new Map();
      attrMap.set(row.cafe_id, map);
    }
    map.set(row.key, row.value);
  }

  const photosByCafe = new Map<string, AdminCafePhotoItem[]>();
  for (const row of cafePhotosRes.error ? [] : (cafePhotosRes.data ?? [])) {
    const url = buildStoragePhotoUrl(row.storage_path);
    if (!url) continue;
    const list = photosByCafe.get(row.cafe_id) ?? [];
    list.push({
      id: row.id,
      source: "cafe_photos",
      storagePath: row.storage_path,
      url,
      alt: row.alt ?? null,
      credit: row.credit ?? null,
      sortOrder: row.sort_order ?? 0,
      createdAt: row.created_at,
    });
    photosByCafe.set(row.cafe_id, list);
  }
  for (const row of spotPhotosRes.error ? [] : (spotPhotosRes.data ?? [])) {
    const url = buildStoragePhotoUrl(row.storage_path);
    if (!url) continue;
    const list = photosByCafe.get(row.spot_key) ?? [];
    if (list.some((p) => p.storagePath === row.storage_path)) continue;
    list.push({
      id: row.id,
      source: "spot_photos",
      storagePath: row.storage_path,
      url,
      alt: row.caption ?? null,
      credit: "Community contributor",
      sortOrder: 99,
      createdAt: row.created_at,
    });
    photosByCafe.set(row.spot_key, list);
  }

  const savesByCafe = new Map<string, number>();
  for (const row of savedRes.error ? [] : (savedRes.data ?? [])) {
    savesByCafe.set(row.spot_key, (savesByCafe.get(row.spot_key) ?? 0) + 1);
  }

  const viewsByCafe = new Map<string, number>();
  for (const row of viewsRes.error ? [] : (viewsRes.data ?? [])) {
    if (row.cafe_id) {
      viewsByCafe.set(row.cafe_id, (viewsByCafe.get(row.cafe_id) ?? 0) + 1);
    }
  }

  return cafes.map((row) => {
    const attrs = attrMap.get(row.id);
    const outlet = asString(attrs?.get("outlet_coverage"), "some");
    const noise = asString(attrs?.get("noise_level"), "moderate");
    const policy = asString(attrs?.get("laptop_policy"), "welcome");
    const rawTags = attrs?.get("tags");

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description ?? "",
      addressLine: row.address_line ?? "",
      barangay: row.barangay ?? "",
      city: row.city ?? "",
      province: row.province ?? "",
      lat: Number(row.lat),
      lng: Number(row.lng),
      priceBand: Number(row.price_band ?? 2),
      cheapestDrink: asNumber(row.cheapest_drink),
      avgDrink: asNumber(row.avg_drink),
      opensAt: row.opens_at ? String(row.opens_at).slice(0, 5) : null,
      closesAt: row.closes_at ? String(row.closes_at).slice(0, 5) : null,
      is24h: Boolean(row.is_24h),
      closedDays: Array.isArray(row.closed_days) ? row.closed_days : [],
      phone: row.phone ?? null,
      facebookUrl: row.facebook_url ?? null,
      instagramUrl: row.instagram_url ?? null,
      status: row.status,
      workScore: asNumber(row.work_score),
      lastVerifiedAt: row.last_verified_at ?? null,
      confirmations: Number(row.confirmations ?? 0),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      wifiMbps: asNumber(attrs?.get("wifi_mbps")),
      outletCoverage:
        outlet === "none" || outlet === "some" || outlet === "most" ? outlet : "some",
      noiseLevel:
        noise === "quiet" || noise === "moderate" || noise === "lively"
          ? noise
          : "moderate",
      aircon: typeof attrs?.get("aircon") === "boolean" ? (attrs.get("aircon") as boolean) : true,
      laptopPolicy:
        policy === "welcome" || policy === "limited" || policy === "discouraged"
          ? policy
          : "welcome",
      timeLimitMins: asNumber(attrs?.get("time_limit_mins")),
      minSpend: asNumber(attrs?.get("min_spend")),
      studentDiscount: Boolean(attrs?.get("student_discount")),
      gcash: typeof attrs?.get("gcash") === "boolean" ? (attrs.get("gcash") as boolean) : true,
      seats: asNumber(attrs?.get("seats")) ?? 0,
      tags: Array.isArray(rawTags)
        ? rawTags.filter((t): t is string => typeof t === "string")
        : [],
      commuteNote: asString(attrs?.get("commute_note"), ""),
      toneFrom: asString(attrs?.get("tone_from"), "#f3d9b1"),
      toneTo: asString(attrs?.get("tone_to"), "#d99a5b"),
      photos: photosByCafe.get(row.id) ?? [],
      viewsCount: viewsByCafe.get(row.id) ?? 0,
      favoritesCount: savesByCafe.get(row.id) ?? 0,
    };
  });
}

export async function loadAdminUsers(
  adminClient: SupabaseClient,
): Promise<{ users: AdminUserItem[]; missingMigration: boolean }> {
  const [profilesInfo, authUsers, suggestionsRes, savedRes] = await Promise.all([
    safeSelectProfiles(adminClient),
    fetchAllAuthUsers(adminClient),
    fetchAllRows<{
      id: string;
      type: string;
      status: string;
      payload: Record<string, unknown> | null;
      submitted_by: string | null;
      created_at: string;
    }>((from, to) =>
      adminClient
        .from("suggestions")
        .select("id, type, status, payload, submitted_by, created_at")
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAllRows<{ user_id: string }>(
      (from, to) =>
        adminClient
          .from("saved_spots")
          .select("user_id")
          .order("user_id", { ascending: true })
          .order("spot_key", { ascending: true })
          .range(from, to),
      50000,
    ),
  ]);

  const authById = new Map(authUsers.map((u) => [u.id, u]));

  const suggestionsByUser = new Map<
    string,
    Array<{ id: string; type: string; cafeName: string; status: string; createdAt: string }>
  >();
  for (const s of suggestionsRes.error ? [] : (suggestionsRes.data ?? [])) {
    if (!s.submitted_by) continue;
    const p = (s.payload ?? {}) as Record<string, unknown>;
    const list = suggestionsByUser.get(s.submitted_by) ?? [];
    list.push({
      id: s.id,
      type: s.type,
      cafeName: asString(p.name, "Cafe suggestion"),
      status: s.status,
      createdAt: s.created_at,
    });
    suggestionsByUser.set(s.submitted_by, list);
  }

  const savedByUser = new Map<string, number>();
  for (const row of savedRes.error ? [] : (savedRes.data ?? [])) {
    savedByUser.set(row.user_id, (savedByUser.get(row.user_id) ?? 0) + 1);
  }

  const users: AdminUserItem[] = profilesInfo.rows.map((profile) => {
    const authUser = authById.get(profile.id);
    const submissions = suggestionsByUser.get(profile.id) ?? [];
    const bannedUntil = (authUser as { banned_until?: string | null } | undefined)
      ?.banned_until;
    const isBannedInAuth = Boolean(
      bannedUntil && new Date(bannedUntil).getTime() > Date.now(),
    );

    const status: "active" | "suspended" =
      profile.account_status === "suspended" || isBannedInAuth
        ? "suspended"
        : "active";

    return {
      id: profile.id,
      displayName: profile.display_name || authUser?.email?.split("@")[0] || "User",
      email: profile.email ?? authUser?.email ?? null,
      avatarUrl: profile.avatar_url ?? null,
      role: profile.role === "admin" ? "admin" : "contributor",
      accountStatus: status,
      suspendedAt: profile.suspended_at ?? null,
      suspendedReason: profile.suspended_reason ?? null,
      trustLevel: Number(profile.trust_level ?? 0),
      acceptedEdits: Number(profile.accepted_edits ?? 0),
      createdAt: profile.created_at,
      lastSignInAt: authUser?.last_sign_in_at ?? null,
      suggestionsTotal: submissions.length,
      suggestionsPending: submissions.filter(
        (s) => s.status === "pending" || s.status === "needs_info",
      ).length,
      savedCount: savedByUser.get(profile.id) ?? 0,
      recentSubmissions: submissions.slice(0, 8),
    };
  });

  return { users, missingMigration: profilesInfo.missingMigration };
}

export async function loadAdminReportsAndLogs(
  adminClient: SupabaseClient,
): Promise<{
  reports: AdminReportItem[];
  auditLogs: AuditLogEntry[];
  schemaWarnings: string[];
}> {
  const schemaWarnings: string[] = [];
  const [reportsRes, suggestionReportsRes, auditRes, profilesInfo, cafesRes] =
    await Promise.all([
      adminClient
        .from("cafe_reports")
        .select(
          "id, cafe_id, spot_key, cafe_name, category, description, status, reported_by, resolved_by, resolution_note, resolved_at, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(300),
      adminClient
        .from("suggestions")
        .select(
          "id, type, cafe_id, payload, note, status, submitted_by, reviewed_by, reviewed_at, admin_note, created_at",
        )
        .in("type", ["edit", "closed", "duplicate"])
        .order("created_at", { ascending: false })
        .limit(200),
      adminClient
        .from("audit_log")
        .select("id, actor_id, action, entity, entity_id, before, after, created_at")
        .order("created_at", { ascending: false })
        .limit(500),
      safeSelectProfiles(adminClient),
      fetchAllRows<{ id: string; slug: string; name: string }>((from, to) =>
        adminClient
          .from("cafes")
          .select("id, slug, name")
          .order("id", { ascending: true })
          .range(from, to),
      ),
    ]);

  if (isMissingRelationOrColumn(reportsRes.error)) {
    schemaWarnings.push(
      "Run supabase/migrations/0005_admin_dashboard.sql to enable the `cafe_reports` table (edit/closure suggestions are still shown below).",
    );
  }

  const profileById = new Map(profilesInfo.rows.map((p) => [p.id, p]));
  const cafeById = new Map(
    (cafesRes.error ? [] : (cafesRes.data ?? [])).map((c) => [c.id, c]),
  );

  const directReports: AdminReportItem[] = (
    reportsRes.error ? [] : (reportsRes.data ?? [])
  ).map((row) => {
    const reporter = row.reported_by ? profileById.get(row.reported_by) : undefined;
    const resolver = row.resolved_by ? profileById.get(row.resolved_by) : undefined;
    const cafe = row.cafe_id ? cafeById.get(row.cafe_id) : undefined;
    return {
      id: row.id,
      source: "cafe_report",
      cafeId: row.cafe_id,
      cafeSlug: cafe?.slug ?? null,
      spotKey: row.spot_key ?? null,
      cafeName: row.cafe_name || cafe?.name || "Cafe",
      category: row.category,
      description: row.description,
      status: row.status,
      reporterName: reporter?.display_name || "Anonymous user",
      reporterEmail: reporter?.email ?? null,
      resolverName: resolver?.display_name ?? null,
      resolutionNote: row.resolution_note ?? null,
      resolvedAt: row.resolved_at ?? null,
      createdAt: row.created_at,
    };
  });

  const suggestionDerivedReports: AdminReportItem[] = (
    suggestionReportsRes.error ? [] : (suggestionReportsRes.data ?? [])
  ).map((row) => {
    const payload = (row.payload ?? {}) as Record<string, unknown>;
    const reporter = row.submitted_by ? profileById.get(row.submitted_by) : undefined;
    const resolver = row.reviewed_by ? profileById.get(row.reviewed_by) : undefined;
    const cafe = row.cafe_id ? cafeById.get(row.cafe_id) : undefined;
    const mappedStatus: AdminReportItem["status"] =
      row.status === "approved"
        ? "resolved"
        : row.status === "rejected"
          ? "dismissed"
          : row.status === "needs_info"
            ? "investigating"
            : "open";
    const category =
      row.type === "closed"
        ? "permanently_closed"
        : row.type === "duplicate"
          ? "duplicate"
          : "wrong_specs";
    return {
      id: row.id,
      source: "suggestion_report",
      cafeId: row.cafe_id,
      cafeSlug: cafe?.slug ?? null,
      spotKey: asString(payload.spot_key) || null,
      cafeName: asString(payload.name, cafe?.name || "Cafe listing"),
      category,
      description:
        row.note ||
        asString(payload.notes) ||
        `User submitted a ${row.type} report for ${asString(payload.name, "this cafe")}.`,
      status: mappedStatus,
      reporterName:
        asString(payload.submitter_name) ||
        reporter?.display_name ||
        "Contributor",
      reporterEmail: asString(payload.submitter_email) || reporter?.email || null,
      resolverName: resolver?.display_name ?? null,
      resolutionNote: row.admin_note ?? null,
      resolvedAt: row.reviewed_at ?? null,
      createdAt: row.created_at,
    };
  });

  const reports = [...directReports, ...suggestionDerivedReports].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  const auditLogs: AuditLogEntry[] = (
    auditRes.error ? [] : (auditRes.data ?? [])
  ).map((row) => {
    const actor = row.actor_id ? profileById.get(row.actor_id) : undefined;
    return {
      id: row.id,
      actorId: row.actor_id,
      actorName: actor?.display_name || "Developer",
      actorEmail: actor?.email ?? null,
      action: row.action,
      entity: row.entity,
      entityId: row.entity_id,
      before: (row.before as Record<string, unknown> | null) ?? null,
      after: (row.after as Record<string, unknown> | null) ?? null,
      createdAt: row.created_at,
    };
  });

  return { reports, auditLogs, schemaWarnings };
}
