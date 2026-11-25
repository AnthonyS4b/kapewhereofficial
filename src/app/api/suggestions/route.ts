import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { suggestionSchema } from "@/lib/validation";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = suggestionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check the form and try again.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const supabase = getAdminClient();

  if (!supabase) {
    return NextResponse.json({ ok: true, mode: "demo" });
  }

  let cafeId: string | null = null;

  if (data.type === "edit" && data.cafeSlug) {
    const { data: cafe, error: cafeError } = await supabase
      .from("cafes")
      .select("id")
      .eq("slug", data.cafeSlug)
      .maybeSingle();

    if (cafeError) {
      console.error("Could not look up cafe for edit suggestion", cafeError);
      return NextResponse.json(
        { error: "Could not check that cafe. Please try again." },
        { status: 500 },
      );
    }

    if (!cafe) {
      return NextResponse.json(
        { error: "That cafe no longer exists. Try suggesting it as a new cafe." },
        { status: 400 },
      );
    }

    cafeId = cafe.id;
  }

  const { error } = await supabase.from("suggestions").insert({
    type: data.type,
    cafe_id: cafeId,
    payload: {
      name: data.cafeName,
      address: data.address,
      city: data.city || "Quezon City",
      facebook_url: data.facebookUrl || null,
      wifi_mbps: data.wifiMbps ?? null,
      outlet_coverage: data.outletCoverage,
      noise_level: data.noiseLevel,
      notes: data.notes || null,
      submitter_name: data.submitterName || null,
      submitter_email: data.submitterEmail || null,
    },
    evidence_urls: data.evidenceUrl ? [data.evidenceUrl] : [],
    note: data.notes || null,
    status: "pending",
  });

  if (error) {
    console.error("Could not insert suggestion", error);
    return NextResponse.json(
      { error: "Could not save the suggestion. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, mode: "stored" });
}
