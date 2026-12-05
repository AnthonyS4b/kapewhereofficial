import { NextResponse } from "next/server";
import {
  buildStoragePhotoUrl,
  type CafeRealPhoto,
} from "@/lib/cafe-photos";
import { getPublicClient } from "@/lib/supabase/public";

const USER_AGENT =
  "KapeWhere/0.1 (cafe photo resolver; https://kapewhere.ph)";
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

const photoCache = new Map<
  string,
  { expiresAt: number; photos: CafeRealPhoto[] }
>();

function rememberPhotos(key: string, photos: CafeRealPhoto[]) {
  if (photoCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = photoCache.keys().next().value;
    if (oldest) photoCache.delete(oldest);
  }
  photoCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, photos });
}

function stripHtml(raw: string | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractCommonsTitle(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^(File|Category):/i.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    const isWikiHost =
      host === "wikimedia.org" ||
      host.endsWith(".wikimedia.org") ||
      host === "wikipedia.org" ||
      host.endsWith(".wikipedia.org");
    if (!isWikiHost) return null;

    const match = url.pathname.match(/\/wiki\/((?:File|Category):.+)$/i);
    if (match) return decodeURIComponent(match[1]);

    const mediaFile = url.hash.match(/#\/media\/(File:.+)$/i);
    if (mediaFile) return decodeURIComponent(mediaFile[1]);
  } catch {
    return null;
  }

  return null;
}

function isDirectImageUrl(candidate: string): string | null {
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    if (extractCommonsTitle(candidate)) return null;
    if (/\.(jpe?g|png|webp|avif)$/i.test(url.pathname)) {
      return url.toString();
    }
    if (url.hostname.toLowerCase() === "upload.wikimedia.org") {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

interface CommonsPage {
  title?: string;
  imageinfo?: Array<{
    url?: string;
    thumburl?: string;
    descriptionurl?: string;
    mime?: string;
    extmetadata?: {
      Artist?: { value?: string };
      LicenseShortName?: { value?: string };
      ObjectName?: { value?: string };
    };
  }>;
}

interface PhotoLookupResult {
  photos: CafeRealPhoto[];
  failed: boolean;
}

const EMPTY_LOOKUP: PhotoLookupResult = { photos: [], failed: false };

async function fetchCommonsFiles(
  titles: string[],
): Promise<PhotoLookupResult> {
  if (titles.length === 0) return EMPTY_LOOKUP;
  const params = new URLSearchParams({
    action: "query",
    titles: titles.slice(0, 4).join("|"),
    prop: "imageinfo",
    iiprop: "url|mime|extmetadata",
    iiurlwidth: "1200",
    format: "json",
  });

  try {
    const response = await fetch(
      `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
      {
        headers: { "user-agent": USER_AGENT, accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      },
    );
    if (!response.ok) return { photos: [], failed: true };

    const json = (await response.json()) as {
      query?: { pages?: Record<string, CommonsPage> };
    };
    const pages = Object.values(json.query?.pages ?? {});
    const photos: CafeRealPhoto[] = [];

    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      if (info.mime && !info.mime.startsWith("image/")) continue;
      const rawUrl = info.thumburl ?? info.url;
      if (!rawUrl || !rawUrl.startsWith("https://")) continue;

      const artist = stripHtml(info.extmetadata?.Artist?.value);
      const license = stripHtml(info.extmetadata?.LicenseShortName?.value);
      const objectTitle =
        stripHtml(info.extmetadata?.ObjectName?.value) ||
        (page.title ?? "").replace(/^File:/i, "").replace(/\.[a-z0-9]+$/i, "");

      const creditParts = [
        artist ? `Photo by ${artist}` : "Wikimedia Commons",
        license,
      ].filter(Boolean);

      photos.push({
        id: `commons:${page.title ?? rawUrl}`,
        url: rawUrl,
        caption: objectTitle || "Wikimedia Commons photo",
        attribution: creditParts.join(" · "),
        sourceUrl: info.descriptionurl ?? null,
        sourceType: "wikimedia",
      });
    }

    return { photos, failed: false };
  } catch {
    return { photos: [], failed: true };
  }
}

async function resolveCommonsInput(raw: string): Promise<PhotoLookupResult> {
  const title = extractCommonsTitle(raw);
  if (!title) return EMPTY_LOOKUP;

  if (/^Category:/i.test(title)) {
    const params = new URLSearchParams({
      action: "query",
      list: "categorymembers",
      cmtitle: title,
      cmtype: "file",
      cmlimit: "3",
      format: "json",
    });
    try {
      const res = await fetch(
        `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
        {
          headers: { "user-agent": USER_AGENT, accept: "application/json" },
          cache: "no-store",
          signal: AbortSignal.timeout(5_000),
        },
      );
      if (!res.ok) return { photos: [], failed: true };
      const json = (await res.json()) as {
        query?: { categorymembers?: Array<{ title?: string }> };
      };
      const memberTitles = (json.query?.categorymembers ?? [])
        .map((m) => m.title)
        .filter((t): t is string => Boolean(t));
      return fetchCommonsFiles(memberTitles);
    } catch {
      return { photos: [], failed: true };
    }
  }

  return fetchCommonsFiles([title]);
}

async function resolveWikidataPhotos(
  wikidataId: string,
): Promise<PhotoLookupResult> {
  if (!/^Q\d+$/i.test(wikidataId)) return EMPTY_LOOKUP;
  const params = new URLSearchParams({
    action: "wbgetclaims",
    entity: wikidataId.toUpperCase(),
    property: "P18",
    format: "json",
  });

  try {
    const res = await fetch(
      `https://www.wikidata.org/w/api.php?${params.toString()}`,
      {
        headers: { "user-agent": USER_AGENT, accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      },
    );
    if (!res.ok) return { photos: [], failed: true };

    const json = (await res.json()) as {
      claims?: {
        P18?: Array<{ mainsnak?: { datavalue?: { value?: unknown } } }>;
      };
    };

    const fileNames = (json.claims?.P18 ?? [])
      .map((claim) => claim.mainsnak?.datavalue?.value)
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .slice(0, 3)
      .map((name) => (name.startsWith("File:") ? name : `File:${name}`));

    return fetchCommonsFiles(fileNames);
  } catch {
    return { photos: [], failed: true };
  }
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadCommunitySpotPhotos(
  spotKey: string,
): Promise<PhotoLookupResult> {
  if (!spotKey) return EMPTY_LOOKUP;
  const supabase = getPublicClient();
  if (!supabase) return EMPTY_LOOKUP;

  try {
    const [spotRes, curatedRes] = await Promise.all([
      supabase
        .from("spot_photos")
        .select("id, storage_path, caption")
        .eq("spot_key", spotKey)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(8),
      UUID_RE.test(spotKey)
        ? supabase
            .from("cafe_photos")
            .select("id, storage_path, alt, credit")
            .eq("cafe_id", spotKey)
            .order("sort_order", { ascending: true })
            .limit(8)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (spotRes.error && curatedRes.error) {
      return { photos: [], failed: true };
    }

    const curatedPhotos = (curatedRes.data ?? []).flatMap((row) => {
      const url = buildStoragePhotoUrl(String(row.storage_path ?? ""));
      if (!url) return [];
      return [
        {
          id: `curated:${row.id}`,
          url,
          caption:
            typeof row.alt === "string" && row.alt.trim()
              ? row.alt.trim()
              : "Verified cafe photo",
          attribution:
            typeof row.credit === "string" && row.credit.trim()
              ? row.credit.trim()
              : "KapeWhere verified photo",
          sourceUrl: null,
          sourceType: "community" as const,
        },
      ];
    });

    const spotPhotos = (spotRes.data ?? []).flatMap((row) => {
      const url = buildStoragePhotoUrl(String(row.storage_path ?? ""));
      if (!url) return [];
      return [
        {
          id: `community:${row.id}`,
          url,
          caption:
            typeof row.caption === "string" && row.caption.trim()
              ? row.caption.trim()
              : "Community contributed photo",
          attribution: "Uploaded by a KapeWhere contributor",
          sourceUrl: null,
          sourceType: "community" as const,
        },
      ];
    });

    return {
      photos: [...curatedPhotos, ...spotPhotos],
      failed: Boolean(spotRes.error || curatedRes.error),
    };
  } catch {
    return { photos: [], failed: true };
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const spotKey = searchParams.get("spotKey")?.trim() ?? "";
  const osmImage = searchParams.get("image")?.trim() ?? "";
  const commons = searchParams.get("commons")?.trim() ?? "";
  const wikidata = searchParams.get("wikidata")?.trim() ?? "";

  const cacheKey = `${spotKey}|${osmImage}|${commons}|${wikidata}`;
  const cached = photoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(
      { photos: cached.photos },
      { headers: { "Cache-Control": "public, max-age=60" } },
    );
  }
  if (cached) photoCache.delete(cacheKey);

  const [communityResult, commonsTagResult, commonsImageResult] =
    await Promise.all([
      loadCommunitySpotPhotos(spotKey),
      commons ? resolveCommonsInput(commons) : Promise.resolve(EMPTY_LOOKUP),
      osmImage && extractCommonsTitle(osmImage)
        ? resolveCommonsInput(osmImage)
        : Promise.resolve(EMPTY_LOOKUP),
    ]);

  let hadUpstreamError =
    communityResult.failed ||
    commonsTagResult.failed ||
    commonsImageResult.failed;

  const seenUrls = new Set<string>();
  const collected: CafeRealPhoto[] = [];

  const pushUnique = (items: CafeRealPhoto[]) => {
    for (const item of items) {
      if (seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      collected.push(item);
    }
  };

  pushUnique(communityResult.photos);
  pushUnique(commonsTagResult.photos);
  pushUnique(commonsImageResult.photos);

  if (collected.length === 0 && wikidata) {
    const wikidataResult = await resolveWikidataPhotos(wikidata);
    if (wikidataResult.failed) hadUpstreamError = true;
    pushUnique(wikidataResult.photos);
  }

  if (osmImage) {
    const directUrl = isDirectImageUrl(osmImage);
    if (directUrl) {
      pushUnique([
        {
          id: `osm-img:${directUrl}`,
          url: directUrl,
          caption: "OpenStreetMap linked photo",
          attribution: "Source link from OpenStreetMap contributors",
          sourceUrl: directUrl,
          sourceType: "osm",
        },
      ]);
    }
  }

  if (!hadUpstreamError) {
    rememberPhotos(cacheKey, collected);
  }

  return NextResponse.json(
    { photos: collected },
    {
      headers: {
        "Cache-Control": hadUpstreamError ? "no-store" : "public, max-age=60",
      },
    },
  );
}
