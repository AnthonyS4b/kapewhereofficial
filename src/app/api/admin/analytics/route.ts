import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth";
import {
  loadAdminAnalyticsData,
  type AnalyticsGranularity,
} from "@/lib/admin-data";

export async function GET(request: Request) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  const raw = new URL(request.url).searchParams.get("granularity");
  const granularity: AnalyticsGranularity =
    raw === "weekly" || raw === "monthly" ? raw : "daily";

  try {
    const data = await loadAdminAnalyticsData(guard.adminClient, granularity);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Admin analytics error", error);
    return NextResponse.json(
      { error: "Could not load analytics." },
      { status: 500 },
    );
  }
}
