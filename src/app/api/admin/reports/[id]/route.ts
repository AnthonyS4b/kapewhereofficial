import { NextResponse } from "next/server";
import { requireAdminApi, writeAuditLog } from "@/lib/admin-auth";
import { adminReportActionSchema } from "@/lib/admin-validation";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  if (source === "suggestion_report") {
    const mappedStatus =
      status === "resolved"
        ? "approved"
        : status === "dismissed"
          ? "rejected"
          : status === "investigating"
            ? "needs_info"
            : "pending";

    const { data: existing } = await adminClient
      .from("suggestions")
      .select("id, status, admin_note")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    const { error: updateErr } = await adminClient
      .from("suggestions")
      .update({
        status: mappedStatus,
        admin_note: resolutionNote || null,
        reviewed_by: actor.id,
        reviewed_at: nowIso,
      })
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json({ error: "Could not update report." }, { status: 500 });
    }

    await writeAuditLog({
      adminClient,
      actorId: actor.id,
      action: status === "dismissed" ? "dismiss_report" : "resolve_report",
      entity: "report",
      entityId: id,
      before: { status: existing.status, admin_note: existing.admin_note },
      after: { status: mappedStatus, resolution_note: resolutionNote || null },
    });

    return NextResponse.json({ ok: true, status });
  }

  const { data: existing, error: fetchErr } = await adminClient
    .from("cafe_reports")
    .select("id, status, resolution_note")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  const isClosed = status === "resolved" || status === "dismissed";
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
    return NextResponse.json({ error: "Could not update report." }, { status: 500 });
  }

  await writeAuditLog({
    adminClient,
    actorId: actor.id,
    action: status === "dismissed" ? "dismiss_report" : "update_report",
    entity: "report",
    entityId: id,
    before: { status: existing.status, resolution_note: existing.resolution_note },
    after: { status, resolution_note: resolutionNote || null },
  });

  return NextResponse.json({ ok: true, status });
}
