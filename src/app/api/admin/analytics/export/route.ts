import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth";
import {
  loadAdminAnalyticsData,
  loadAdminReportsAndLogs,
  type AnalyticsGranularity,
} from "@/lib/admin-data";
import { escapeCsvCell } from "@/lib/admin-validation";

function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export async function GET(request: Request) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const rawGranularity = searchParams.get("granularity");
  const granularity: AnalyticsGranularity =
    rawGranularity === "weekly" || rawGranularity === "monthly"
      ? rawGranularity
      : "daily";
  const dataset = searchParams.get("dataset") || "activity";
  if (
    dataset !== "activity" &&
    dataset !== "cafes" &&
    dataset !== "locations" &&
    dataset !== "audit"
  ) {
    return NextResponse.json(
      { error: "Unknown export dataset." },
      { status: 400 },
    );
  }
  const stamp = new Date().toISOString().slice(0, 10);

  try {
    if (dataset === "audit") {
      const { auditLogs } = await loadAdminReportsAndLogs(guard.adminClient);
      const csv = toCsv(
        ["Timestamp", "Actor", "Actor Email", "Action", "Entity", "Entity ID", "Before", "After"],
        auditLogs.map((row) => [
          row.createdAt,
          row.actorName,
          row.actorEmail ?? "",
          row.action,
          row.entity,
          row.entityId ?? "",
          row.before ? JSON.stringify(row.before) : "",
          row.after ? JSON.stringify(row.after) : "",
        ]),
      );
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="kapewhere-audit-logs-${stamp}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const analytics = await loadAdminAnalyticsData(guard.adminClient, granularity);

    if (dataset === "cafes") {
      const csv = toCsv(
        ["Cafe Name", "City", "Slug", "Views", "Favorites", "Engagement Score"],
        analytics.popularCafes.map((cafe) => [
          cafe.name,
          cafe.city,
          cafe.slug ?? "",
          cafe.views,
          cafe.favorites,
          cafe.score,
        ]),
      );
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="kapewhere-popular-cafes-${stamp}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    if (dataset === "locations") {
      const csv = toCsv(
        ["Location / Query", "Search Count", "Last Searched"],
        analytics.searchedLocations.map((loc) => [
          loc.query,
          loc.count,
          loc.lastSearchedAt,
        ]),
      );
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="kapewhere-searched-locations-${stamp}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const csv = toCsv(
      [
        "Period Key",
        "Period Label",
        "Cafe Views",
        "Location Searches",
        "Directions Requests",
        "User Registrations",
        "Cafe Suggestions",
        "Cafe Favorites",
      ],
      analytics.series.map((b) => [
        b.key,
        b.label,
        b.views,
        b.searches,
        b.directions,
        b.registrations,
        b.suggestions,
        b.saves,
      ]),
    );

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="kapewhere-analytics-${granularity}-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("CSV export error", error);
    return NextResponse.json(
      { error: "Could not generate CSV export." },
      { status: 500 },
    );
  }
}
