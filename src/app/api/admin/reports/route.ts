import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth";
import { loadAdminReportsAndLogs } from "@/lib/admin-data";

export async function GET() {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  try {
    const data = await loadAdminReportsAndLogs(guard.adminClient);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Admin reports fetch error", error);
    return NextResponse.json(
      { error: "Could not load reports and activity logs." },
      { status: 500 },
    );
  }
}
