import { NextResponse } from "next/server";
import {
  requireAdminApi,
  revalidateCafeCatalog,
  writeAuditLog,
} from "@/lib/admin-auth";
import { adminReportActionSchema } from "@/lib/admin-validation";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function reportAuditAction(
  status: "open" | "investigating" | "resolved" | "dismissed",
): string {
  switch (status) {
    case "resolved":
      return "resolve_report";
    case "dismissed":
      return "dismiss_report";
    case "investigating":
      return "investigate_report";
    case "open":
      return "reopen_report";
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid report ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = adminReportActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid report update payload." },
      { status: 400 },
    );
  }

  const source = new URL(request.url).searchParams.get("source") || "cafe_report";
  const { adminClient, actor } = guard;
  const { status, resolutionNote } = parsed.data;
  const nowIso = new Date().toISOString();
  const isClosed = status === "resolved" || status === "dismissed";

  if (source === "suggestion_report") {
    const mappedStatus =
      status === "resolved"
        ? "approved"
        : status === "dismissed"
          ? "rejected"
          : status === "investigating"
            ? "needs_info"
            : "pending";

    const { data: existing, error: lookupErr } = await adminClient
      .from("suggestions")
      .select("id, type, cafe_id, status, admin_note, submitted_by")
      .eq("id", id)
      .in("type", ["edit", "closed", "duplicate"])
      .maybeSingle();

    if (lookupErr) {
      return NextResponse.json(
        { error: "Could not load report." },
        { status: 500 },
      );
    }

    if (!existing) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    let targetCafeSlug: string | null = null;
    if (existing.cafe_id) {
      const { data: targetCafe } = await adminClient
        .from("cafes")
        .select("id, slug")
        .eq("id", existing.cafe_id)
        .maybeSingle();
      targetCafeSlug = targetCafe?.slug ?? null;
    }

    // Resolving a closure report applies the closure to the live cafe listing.
    if (status === "resolved" && existing.type === "closed" && existing.cafe_id) {
      const { error: closeErr } = await adminClient
        .from("cafes")
        .update({
          status: "closed",
          last_verified_at: nowIso,
          verified_by: actor.id,
        })
        .eq("id", existing.cafe_id);

      if (closeErr) {
        console.error("Failed closing cafe from report resolution", closeErr);
        return NextResponse.json(
          { error: "Could not mark target café as closed." },
          { status: 500 },
        );
      }
    }

    const { error: updateErr } = await adminClient
      .from("suggestions")
      .update({
        status: mappedStatus,
        admin_note: resolutionNote || null,
        reviewed_by: status === "open" ? null : actor.id,
        reviewed_at: status === "open" ? null : nowIso,
      })
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json(
        { error: "Could not update report." },
        { status: 500 },
      );
    }

    if (
      status === "resolved" &&
      existing.status !== "approved" &&
      existing.submitted_by
    ) {
      const { data: subProfile } = await adminClient
        .from("profiles")
        .select("accepted_edits")
        .eq("id", existing.submitted_by)
        .maybeSingle();
      if (subProfile) {
        await adminClient
          .from("profiles")
          .update({ accepted_edits: Number(subProfile.accepted_edits ?? 0) + 1 })
          .eq("id", existing.submitted_by);
      }
    }

    if (targetCafeSlug && status === "resolved") {
      revalidateCafeCatalog(targetCafeSlug);
    }

    await writeAuditLog({
      adminClient,
      actorId: actor.id,
      action: reportAuditAction(status),
      entity: "report",
      entityId: id,
      before: {
        source: "suggestion_report",
        type: existing.type,
        status: existing.status,
        admin_note: existing.admin_note,
      },
      after: {
        source: "suggestion_report",
        type: existing.type,
        status: mappedStatus,
        resolution_note: resolutionNote || null,
      },
    });

    return NextResponse.json({ ok: true, status });
  }

  const { data: existing, error: fetchErr } = await adminClient
    .from("cafe_reports")
    .select("id, status, resolution_note")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json(
      { error: "Could not load report." },
      { status: 500 },
    );
  }

  if (!existing) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  const { error: updateErr } = await adminClient
    .from("cafe_reports")
    .update({
      status,
      resolution_note: resolutionNote || null,
      resolved_by: isClosed ? actor.id : null,
      resolved_at: isClosed ? nowIso : null,
    })
    .eq("id", id);

  if (updateErr) {
    return NextResponse.json(
      { error: "Could not update report." },
      { status: 500 },
    );
  }

  await writeAuditLog({
    adminClient,
    actorId: actor.id,
    action: reportAuditAction(status),
    entity: "report",
    entityId: id,
    before: { status: existing.status, resolution_note: existing.resolution_note },
    after: { status, resolution_note: resolutionNote || null },
  });

  return NextResponse.json({ ok: true, status });
}
