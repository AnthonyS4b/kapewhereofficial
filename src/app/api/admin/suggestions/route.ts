import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth";
import { loadAdminSuggestions } from "@/lib/admin-data";

export async function GET() {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  try {
    const suggestions = await loadAdminSuggestions(guard.adminClient);
    return NextResponse.json(
      { suggestions },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Admin suggestions fetch error", error);
    return NextResponse.json(
      { error: "Could not load cafe suggestions." },
      { status: 500 },
    );
  }
}
