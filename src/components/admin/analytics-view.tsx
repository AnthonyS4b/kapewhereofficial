"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  Coffee,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Inbox,
  Loader2,
  MapPin,
  Navigation,
  Search,
  UserPlus,
} from "lucide-react";
import {
  ActivityChart,
  type ChartSeriesConfig,
} from "@/components/admin/activity-chart";
import type {
  AdminAnalyticsData,
  AnalyticsGranularity,
} from "@/lib/admin-data";

const ACTIVITY_SERIES: ChartSeriesConfig[] = [
  { key: "views", label: "Café views", color: "#231a12" },
  { key: "searches", label: "Location searches", color: "#b45309" },
  { key: "directions", label: "Directions", color: "#0f766e" },
];

const GROWTH_SERIES: ChartSeriesConfig[] = [
  { key: "registrations", label: "Registrations", color: "#2563eb" },
  { key: "suggestions", label: "Suggestions", color: "#b45309" },
  { key: "saves", label: "Favorites", color: "#047857" },
];

const GRANULARITY_OPTIONS: Array<{
  value: AnalyticsGranularity;
  label: string;
  windowLabel: string;
}> = [
  { value: "daily", label: "Daily", windowLabel: "Last 30 days" },
  { value: "weekly", label: "Weekly", windowLabel: "Last 12 weeks" },
  { value: "monthly", label: "Monthly", windowLabel: "Last 12 months" },
];

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });
}

function formatManilaDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Manila",
  });
}

export default function AdminAnalyticsView({
  initialData,
}: {
  initialData: AdminAnalyticsData;
}) {
  const [data, setData] = useState<AdminAnalyticsData>(initialData);
  const [prevInitialData, setPrevInitialData] =
    useState<AdminAnalyticsData>(initialData);
  if (prevInitialData !== initialData) {
    setPrevInitialData(initialData);
    setData(initialData);
  }
  const [loadingGranularity, setLoadingGranularity] =
    useState<AnalyticsGranularity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cafeQuery, setCafeQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");

  const activeOption =
    GRANULARITY_OPTIONS.find((opt) => opt.value === data.granularity) ??
    GRANULARITY_OPTIONS[0];

  async function handleGranularityChange(next: AnalyticsGranularity) {
    if (next === data.granularity && !error) return;
    setLoadingGranularity(next);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/analytics?granularity=${encodeURIComponent(next)}`,
        { cache: "no-store" },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Could not refresh analytics.");
      }
      const payload = (await res.json()) as AdminAnalyticsData;
      setData(payload);
      if (typeof window !== "undefined") {
        const nextUrl =
          next === "daily"
            ? "/admin/analytics"
            : `/admin/analytics?granularity=${encodeURIComponent(next)}`;
        window.history.replaceState(window.history.state, "", nextUrl);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load analytics.",
      );
    } finally {
      setLoadingGranularity(null);
    }
  }

  const filteredCafes = useMemo(() => {
    const q = cafeQuery.trim().toLowerCase();
    if (!q) return data.popularCafes;
    return data.popularCafes.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.city.toLowerCase().includes(q),
    );
  }, [cafeQuery, data.popularCafes]);

  const filteredLocations = useMemo(() => {
    const q = locationQuery.trim().toLowerCase();
    if (!q) return data.searchedLocations;
    return data.searchedLocations.filter((l) =>
      l.query.toLowerCase().includes(q),
    );
  }, [data.searchedLocations, locationQuery]);

  const maxLocationCount = Math.max(
    1,
    ...data.searchedLocations.map((l) => l.count),
  );
  const maxCityCount = Math.max(
    1,
    ...data.cityBreakdown.map((c) => c.count),
  );

  return (
    <div className="space-y-6">
      {/* Print-only Executive Header for PDF Export */}
      <div className="hidden border-b border-espresso/20 pb-4 print:block">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-espresso">
              KapeWhere Analytics Report
            </h1>
            <p className="mt-1 text-xs text-espresso/70">
              Timeframe: {activeOption.label} ({activeOption.windowLabel}) ·
              Asia/Manila timezone
            </p>
          </div>
          <p className="font-mono text-xs text-espresso/60">
            Generated {formatManilaDate(data.generatedAt)}
          </p>
        </div>
      </div>

      {data.schemaWarnings.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950"
          data-admin-no-print=""
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
          <div className="space-y-1">
            <p className="font-semibold">Schema update needed for full telemetry</p>
            <ul className="list-disc space-y-0.5 pl-4 text-amber-900">
              {data.schemaWarnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Controls & Export Bar */}
      <div
        data-admin-no-print=""
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-espresso/12 bg-white p-3.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-espresso/60">Window:</span>
          <div
            role="group"
            aria-label="Analytics timeframe"
            className="inline-flex rounded-lg border border-espresso/12 bg-[#faf7f2] p-0.5"
          >
            {GRANULARITY_OPTIONS.map((option) => {
              const active = data.granularity === option.value;
              const busy = loadingGranularity === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={loadingGranularity !== null}
                  onClick={() => handleGranularityChange(option.value)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-espresso text-white shadow-xs"
                      : "text-espresso/75 hover:text-espresso"
                  }`}
                >
                  {busy && <Loader2 className="size-3 animate-spin" />}
                  {option.label}
                </button>
              );
            })}
          </div>
          <span className="text-xs text-espresso/55">
            {activeOption.windowLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/admin/analytics/export?granularity=${data.granularity}&dataset=activity`}
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-3 py-1.5 text-xs font-semibold text-espresso transition hover:bg-espresso/5"
          >
            <Download className="size-3.5" />
            Activity CSV
          </a>
          <a
            href={`/api/admin/analytics/export?granularity=${data.granularity}&dataset=cafes`}
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-3 py-1.5 text-xs font-semibold text-espresso transition hover:bg-espresso/5"
          >
            <Download className="size-3.5" />
            Cafés CSV
          </a>
          <a
            href={`/api/admin/analytics/export?granularity=${data.granularity}&dataset=locations`}
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-3 py-1.5 text-xs font-semibold text-espresso transition hover:bg-espresso/5"
          >
            <Download className="size-3.5" />
            Locations CSV
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-espresso px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-espresso/90"
          >
            <FileText className="size-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      {/* Timeframe Totals Strip */}
      <section
        aria-label="Timeframe totals"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      >
        <MetricTile
          icon={Eye}
          label="Café views"
          value={data.totals.views}
          sub={activeOption.windowLabel}
        />
        <MetricTile
          icon={Search}
          label="Location searches"
          value={data.totals.searches}
          sub={activeOption.windowLabel}
        />
        <MetricTile
          icon={Navigation}
          label="Directions requests"
          value={data.totals.directions}
          sub={activeOption.windowLabel}
        />
        <MetricTile
          icon={UserPlus}
          label="User signups"
          value={data.totals.registrations}
          sub={activeOption.windowLabel}
        />
        <MetricTile
          icon={Inbox}
          label="Café suggestions"
          value={data.totals.suggestions}
          sub={activeOption.windowLabel}
        />
        <MetricTile
          icon={Bookmark}
          label="Saved favorites"
          value={data.totals.saves}
          sub={activeOption.windowLabel}
        />
      </section>

      {/* Interactive Time-Series Charts */}
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl border border-espresso/12 bg-white p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-bold text-espresso">
              Discovery &amp; exploration activity
            </h2>
            <p className="text-xs text-espresso/60">
              Café detail views, location searches, and route requests (
              {activeOption.windowLabel.toLowerCase()})
            </p>
          </div>
          <ActivityChart
            key={`activity-${data.granularity}`}
            data={data.series}
            series={ACTIVITY_SERIES}
            height={230}
            emptyLabel="No views, searches, or directions recorded in this timeframe yet."
          />
        </section>

        <section className="rounded-xl border border-espresso/12 bg-white p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-bold text-espresso">
              User registrations &amp; contributions
            </h2>
            <p className="text-xs text-espresso/60">
              New accounts, community café suggestions, and saved favorites (
              {activeOption.windowLabel.toLowerCase()})
            </p>
          </div>
          <ActivityChart
            key={`growth-${data.granularity}`}
            data={data.series}
            series={GROWTH_SERIES}
            height={230}
            emptyLabel="No registrations, suggestions, or favorites recorded in this timeframe yet."
          />
        </section>
      </div>

      {/* Popular Cafes + Searched Locations */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <section className="rounded-xl border border-espresso/12 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-espresso/10 pb-3.5">
            <div>
              <h2 className="font-display text-base font-bold text-espresso">
                Most popular cafés
              </h2>
              <p className="text-xs text-espresso/60">
                Ranked by views in window plus total saved favorites
              </p>
            </div>
            <div className="relative" data-admin-no-print="">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-espresso/45" />
              <input
                type="search"
                value={cafeQuery}
                onChange={(e) => setCafeQuery(e.target.value)}
                placeholder="Filter cafés..."
                aria-label="Filter popular cafés"
                className="w-44 rounded-lg border border-espresso/15 bg-[#faf7f2] py-1.5 pr-3 pl-8 text-xs text-espresso placeholder:text-espresso/45 focus:border-caramel focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {filteredCafes.length === 0 ? (
            <div className="py-10 text-center text-xs text-espresso/55">
              {data.popularCafes.length === 0
                ? "No café views or favorites recorded yet."
                : "No cafés match that filter."}
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-espresso/10 text-[11px] font-semibold uppercase tracking-wide text-espresso/50">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Café</th>
                    <th className="py-2 pr-3 text-right">Views</th>
                    <th className="py-2 pr-3 text-right">Favorites</th>
                    <th className="py-2 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-espresso/8">
                  {filteredCafes.map((cafe, index) => (
                    <tr key={cafe.key} className="hover:bg-[#faf7f2]/70">
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-espresso/45">
                        {index + 1}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-espresso">
                              {cafe.name}
                            </p>
                            <p className="truncate text-[11px] text-espresso/55">
                              {cafe.city || "Unspecified area"}
                            </p>
                          </div>
                          <div
                            className="ml-auto flex shrink-0 items-center gap-1.5"
                            data-admin-no-print=""
                          >
                            {cafe.cafeId && (
                              <Link
                                href={`/admin/cafes?edit=${encodeURIComponent(cafe.cafeId)}`}
                                className="rounded border border-espresso/15 px-1.5 py-0.5 text-[10px] font-semibold text-espresso/75 hover:bg-espresso/5 hover:text-espresso"
                              >
                                Edit
                              </Link>
                            )}
                            {cafe.slug && (
                              <Link
                                href={`/cafes/${cafe.slug}`}
                                target="_blank"
                                aria-label={`Open ${cafe.name} public page`}
                                className="text-espresso/45 hover:text-espresso"
                              >
                                <ExternalLink className="size-3.5" />
                              </Link>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-espresso">
                        {cafe.views.toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-emerald-800">
                        {cafe.favorites.toLocaleString()}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-caramel-ink">
                        {cafe.score.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-espresso/12 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-espresso/10 pb-3.5">
            <div>
              <h2 className="font-display text-base font-bold text-espresso">
                Most searched locations
              </h2>
              <p className="text-xs text-espresso/60">
                Top geocoder queries and preset areas
              </p>
            </div>
            <div className="relative" data-admin-no-print="">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-espresso/45" />
              <input
                type="search"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                placeholder="Filter area..."
                aria-label="Filter searched locations"
                className="w-36 rounded-lg border border-espresso/15 bg-[#faf7f2] py-1.5 pr-2.5 pl-8 text-xs text-espresso placeholder:text-espresso/45 focus:border-caramel focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {filteredLocations.length === 0 ? (
            <div className="py-10 text-center text-xs text-espresso/55">
              {data.searchedLocations.length === 0
                ? "No location searches recorded yet."
                : "No locations match that filter."}
            </div>
          ) : (
            <ul className="mt-3 space-y-3">
              {filteredLocations.map((loc) => {
                const pct = Math.max(
                  6,
                  Math.round((loc.count / maxLocationCount) * 100),
                );
                return (
                  <li key={loc.query} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-1.5 font-medium text-espresso">
                        <MapPin className="size-3.5 shrink-0 text-caramel-ink" />
                        <span className="truncate">{loc.query}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-espresso">
                        {loc.count.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-espresso/8">
                      <div
                        className="h-full rounded-full bg-caramel"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-espresso/45">
                      Last searched {formatTimestamp(loc.lastSearchedAt)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Catalog Coverage by City */}
      <section className="rounded-xl border border-espresso/12 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-espresso/10 pb-3.5">
          <div>
            <h2 className="font-display text-base font-bold text-espresso">
              Listed cafés by city
            </h2>
            <p className="text-xs text-espresso/60">
              Published versus total listings currently stored in the database
            </p>
          </div>
          <Link
            href="/admin/cafes"
            data-admin-no-print=""
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-caramel-ink hover:text-espresso"
          >
            <Coffee className="size-3.5" />
            Manage catalog
          </Link>
        </div>

        {data.cityBreakdown.length === 0 ? (
          <div className="py-8 text-center text-xs text-espresso/55">
            No cafés have been added to the catalog yet.
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.cityBreakdown.map((item) => {
              const widthPct = Math.min(
                100,
                Math.max(8, Math.round((item.count / maxCityCount) * 100)),
              );
              const publishedPct =
                item.count > 0
                  ? Math.min(100, Math.round((item.published / item.count) * 100))
                  : 0;
              return (
                <div
                  key={item.city}
                  className="rounded-lg border border-espresso/10 bg-[#faf7f2]/70 p-3"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-espresso">
                      {item.city}
                    </p>
                    <p className="shrink-0 font-mono text-[11px] tabular-nums text-espresso/75">
                      {item.published}/{item.count} live
                    </p>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-espresso/10">
                    <div
                      className="h-full rounded-full bg-espresso/25"
                      style={{ width: `${widthPct}%` }}
                    >
                      <div
                        className="h-full rounded-full bg-emerald-700"
                        style={{ width: `${publishedPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function MetricTile({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Eye;
  label: string;
  value: number;
  sub: string;
}) {
  return (
    <div className="rounded-xl border border-espresso/12 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-espresso/65">{label}</span>
        <Icon className="size-4 text-espresso/45" />
      </div>
      <p className="mt-2 font-display text-2xl font-bold tabular-nums text-espresso">
        {value.toLocaleString()}
      </p>
      <p className="mt-0.5 text-[11px] text-espresso/50">{sub}</p>
    </div>
  );
}
