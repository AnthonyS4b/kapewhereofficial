import { NextResponse } from "next/server";
import { requireAdminApi, writeAuditLog } from "@/lib/admin-auth";
import { adminUserActionSchema } from "@/lib/admin-validation";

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
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = adminUserActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid user moderation payload." },
      { status: 400 },
    );
  }

  const { adminClient, actor } = guard;
  const { action, reason } = parsed.data;

  if (id === actor.id && action === "suspend") {
    return NextResponse.json(
      { error: "You cannot suspend your own active developer account." },
      { status: 400 },
    );
  }

  const { data: target, error: fetchErr } = await adminClient
    .from("profiles")
    .select("id, display_name, role, account_status, suspended_at, suspended_reason")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr) {
    if (fetchErr.message?.includes("account_status")) {
      return NextResponse.json(
        {
          error:
            "Account suspension requires running migration supabase/migrations/0005_admin_dashboard.sql first.",
        },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Could not load user profile." }, { status: 500 });
  }

  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  if (
    action === "suspend" &&
    target.role === "admin" &&
    target.account_status !== "suspended"
  ) {
    const { count } = await adminClient
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .eq("account_status", "active")
      .neq("id", id);

    if ((count ?? 0) < 1) {
      return NextResponse.json(
        { error: "Cannot suspend the last active admin account." },
        { status: 400 },
      );
    }
  }

  const nextStatus = action === "suspend" ? "suspended" : "active";
  const nextReason =
    action === "suspend" ? reason || "Suspended by administrator" : null;
  const nowIso = new Date().toISOString();

  // First enforce ban/unban in Supabase Auth and verify there is no error so
  // `auth.users.banned_until` and `public.profiles.account_status` stay in sync.
  const { error: authErr } = await adminClient.auth.admin.updateUserById(id, {
    ban_duration: action === "suspend" ? "876000h" : "none",
  });

  if (authErr) {
    console.error("Failed updating Supabase Auth ban state", authErr);
    return NextResponse.json(
      { error: "Could not update authentication access for this account." },
      { status: 500 },
    );
  }

  const { error: updateErr } = await adminClient
    .from("profiles")
    .update({
      account_status: nextStatus,
      suspended_at: action === "suspend" ? nowIso : null,
      suspended_reason: nextReason,
    })
    .eq("id", id);

  if (updateErr) {
    console.error("Failed updating profile account_status", updateErr);
    // Roll back Auth ban state so both stores remain synchronized.
    await adminClient.auth.admin
      .updateUserById(id, {
        ban_duration:
          target.account_status === "suspended" ? "876000h" : "none",
      })
      .catch(() => null);
    return NextResponse.json(
      { error: "Could not update user account status." },
      { status: 500 },
    );
  }

  await writeAuditLog({
    adminClient,
    actorId: actor.id,
    action: action === "suspend" ? "suspend_user" : "reactivate_user",
    entity: "user",
    entityId: id,
    before: {
      account_status: target.account_status,
      suspended_reason: target.suspended_reason,
    },
    after: {
      account_status: nextStatus,
      suspended_reason: nextReason,
    },
  });

  return NextResponse.json({ ok: true, accountStatus: nextStatus });
}
