import { NextResponse } from "next/server";
import { publicReportSchema } from "@/lib/admin-validation";
import { getServerClient } from "@/lib/supabase/server";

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

  const { error } = await authSupabase.from("cafe_reports").insert({
    cafe_id: cafeId ?? null,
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
