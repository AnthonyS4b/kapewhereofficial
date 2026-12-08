"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  Coffee,
  Eye,
  Inbox,
  MapPin,
  Search,
  Users,
} from "lucide-react";
import {
  ActivityChart,
  type ChartSeriesConfig,
} from "@/components/admin/activity-chart";
import type { AdminOverviewData } from "@/lib/admin-data";

const ACTIVITY_SERIES: ChartSeriesConfig[] = [
  { key: "views", label: "Café views", color: "#231a12" },
  { key: "searches", label: "Location searches", color: "#b45309" },
  { key: "saves", label: "Favorites", color: "#047857" },
  { key: "registrations", label: "Signups", color: "#2563eb" },
];

function formatRelativeTime(iso: string, referenceIso: string): string {
  const diffMs = Date.parse(referenceIso) - Date.parse(iso);
  if (!Number.isFinite(diffMs) || diffMs < 0) return "Just now";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    timeZone: "Asia/Manila",
  });
}

function formatActionLabel(action: string): string {
  return action
    .replaceAll("_", " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

export default function AdminOverviewView({
  data,
}: {
  data: AdminOverviewData;
}) {
  const { kpis, activitySeries, topCafes, topLocations, recentAudit, schemaWarnings } =
    data;
  const maxLocationSearches = topLocations[0]?.count ?? 1;

  return (
    <div className="space-y-6">
      {schemaWarnings.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
          <div className="space-y-1">
            <p className="font-semibold">Database migration recommended</p>
            <ul className="list-disc space-y-0.5 pl-4 text-amber-900">
              {schemaWarnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Primary KPI Strip */}
      <section
        aria-label="Platform metrics"
        className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-5"
      >
        <KpiCard
          href="/admin/users"
          icon={Users}
          label="Registered users"
          value={kpis.totalUsers.toLocaleString()}
          detail={`${kpis.activeUsers} active, ${kpis.suspendedUsers} suspended · +${kpis.newUsers30d} in 30d`}
        />
        <KpiCard
          href="/admin/cafes"
          icon={Coffee}
          label="Cafés listed"
          value={kpis.totalCafes.toLocaleString()}
          detail={`${kpis.publishedCafes} published, ${kpis.draftCafes} draft`}
        />
        <KpiCard
          href="/admin/suggestions"
          icon={Inbox}
          label="Pending suggestions"
          value={kpis.pendingSuggestions.toLocaleString()}
          detail={
            kpis.pendingSuggestions > 0
              ? "Ready for moderation review"
              : "Moderation queue is clear"
          }
          highlight={kpis.pendingSuggestions > 0}
        />
        <KpiCard
          href="/admin/analytics"
          icon={Bookmark}
          label="Saved favorites"
          value={kpis.totalFavorites.toLocaleString()}
          detail={`${kpis.totalViews30d.toLocaleString()} café views (30d)`}
        />
        <KpiCard
          href="/admin/logs"
          icon={Search}
          label="Location searches"
          value={kpis.totalSearches30d.toLocaleString()}
          detail={`${kpis.openReports} open listing reports`}
          highlight={kpis.openReports > 0}
        />
      </section>

      {/* Platform Activity Chart */}
      <section className="rounded-xl border border-espresso/12 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-espresso">
              Platform activity (last 30 days)
            </h2>
            <p className="text-xs text-espresso/60">
              Live daily totals from database records in Asia/Manila time
            </p>
          </div>
          <Link
            href="/admin/analytics"
            className="inline-flex items-center gap-1 text-xs font-semibold text-caramel-ink hover:text-espresso"
          >
            Full analytics &amp; exports
            <ArrowUpRight className="size-3.5" />
          </Link>
        </div>

        <ActivityChart
          data={activitySeries}
          series={ACTIVITY_SERIES}
          emptyLabel="Events will populate automatically as visitors view cafés, search locations, save spots, and sign up."
        />
      </section>

      {/* Most Viewed & Favorited Cafes + Most Searched Locations */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <section className="rounded-xl border border-espresso/12 bg-white p-5">
          <div className="flex items-center justify-between gap-2 border-b border-espresso/10 pb-3.5">
            <div>
              <h2 className="font-display text-base font-bold text-espresso">
                Most viewed &amp; favorited cafés
              </h2>
              <p className="text-xs text-espresso/60">
                Ranked by real bookmarks and page views
              </p>
            </div>
            <Link
              href="/admin/cafes"
              className="text-xs font-semibold text-caramel-ink hover:text-espresso"
            >
              Manage cafés
            </Link>
          </div>

          {topCafes.length === 0 ? (
            <p className="py-8 text-center text-xs text-espresso/55">
              No café views or saved favorites recorded yet.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-espresso/10 text-espresso/55">
                    <th className="pb-2 font-medium">Café</th>
                    <th className="pb-2 text-right font-medium">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="size-3" /> Views
                      </span>
                    </th>
                    <th className="pb-2 text-right font-medium">
                      <span className="inline-flex items-center gap-1">
                        <Bookmark className="size-3" /> Saves
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-espresso/8">
                  {topCafes.map((cafe) => (
                    <tr key={cafe.key} className="hover:bg-stone-50/80">
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-espresso">
                          {cafe.slug ? (
                            <Link
                              href={`/cafes/${cafe.slug}`}
                              target="_blank"
                              className="hover:text-caramel-ink hover:underline"
                            >
                              {cafe.name}
                            </Link>
                          ) : (
                            cafe.name
                          )}
                        </div>
                        {cafe.city && (
                          <div className="text-[11px] text-espresso/55">
                            {cafe.city}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-espresso/80">
                        {cafe.views.toLocaleString()}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-espresso">
                        {cafe.favorites.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-espresso/12 bg-white p-5">
          <div className="flex items-center justify-between gap-2 border-b border-espresso/10 pb-3.5">
            <div>
              <h2 className="font-display text-base font-bold text-espresso">
                Most searched locations
              </h2>
              <p className="text-xs text-espresso/60">
                Areas queried in Explore &amp; geocoder
              </p>
            </div>
          </div>

          {topLocations.length === 0 ? (
            <p className="py-8 text-center text-xs text-espresso/55">
              No location searches tracked yet.
            </p>
          ) : (
            <ul className="mt-3.5 space-y-3">
              {topLocations.map((loc) => {
                const pct = Math.max(
                  8,
                  Math.round((loc.count / maxLocationSearches) * 100),
                );
                return (
                  <li key={loc.query}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-espresso">
                        <MapPin className="size-3.5 shrink-0 text-caramel" />
                        <span className="truncate">{loc.query}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-espresso/75">
                        {loc.count}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full bg-caramel"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Admin Activity */}
      <section className="rounded-xl border border-espresso/12 bg-white p-5">
        <div className="flex items-center justify-between gap-2 border-b border-espresso/10 pb-3.5">
          <div>
            <h2 className="font-display text-base font-bold text-espresso">
              Recent administrative actions
            </h2>
            <p className="text-xs text-espresso/60">
              Latest approvals, listing edits, account actions, and report updates
            </p>
          </div>
          <Link
            href="/admin/logs"
            className="text-xs font-semibold text-caramel-ink hover:text-espresso"
          >
            Full audit log
          </Link>
        </div>

        {recentAudit.length === 0 ? (
          <p className="py-7 text-center text-xs text-espresso/55">
            Administrative actions will appear here as soon as you approve suggestions, edit cafés, or moderate accounts.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-espresso/8">
            {recentAudit.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-espresso">
                    {entry.actorName}
                  </span>{" "}
                  <span className="text-espresso/70">
                    {formatActionLabel(entry.action)}
                  </span>{" "}
                  <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-espresso/75">
                    {entry.entity}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-espresso/50">
                  {formatRelativeTime(entry.createdAt, data.generatedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function KpiCard({
  href,
  icon: Icon,
  label,
  value,
  detail,
  highlight = false,
}: {
  href: string;
  icon: typeof Users;
  label: string;
  value: string;
  detail: string;
  highlight?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`group flex flex-col justify-between rounded-xl border p-4 transition ${
        highlight
          ? "border-caramel/40 bg-amber-50/40 hover:border-caramel"
          : "border-espresso/12 bg-white hover:border-espresso/30"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-espresso/65">{label}</span>
        <Icon
          className={`size-4 ${highlight ? "text-caramel" : "text-espresso/45"}`}
          aria-hidden="true"
        />
      </div>
      <div className="mt-3">
        <p className="font-display text-2xl font-bold tracking-tight tabular-nums text-espresso">
          {value}
        </p>
        <p className="mt-1 truncate text-[11px] text-espresso/60">{detail}</p>
      </div>
    </Link>
  );
}
