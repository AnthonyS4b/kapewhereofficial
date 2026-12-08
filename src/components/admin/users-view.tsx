"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import type { AdminUserItem } from "@/lib/admin-data";

const PAGE_SIZE = 12;

function formatDate(iso: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Manila",
  });
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });
}

function submissionPillClass(status: string): string {
  switch (status) {
    case "approved":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "rejected":
      return "border-rose-200 bg-rose-50 text-rose-800";
    case "needs_info":
      return "border-amber-200 bg-amber-50 text-amber-900";
    default:
      return "border-stone-200 bg-stone-100 text-espresso/80";
  }
}

export default function AdminUsersView({
  initialUsers,
  missingMigration,
  currentActorId,
}: {
  initialUsers: AdminUserItem[];
  missingMigration: boolean;
  currentActorId: string;
}) {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUserItem[]>(initialUsers);
  const [prevInitialUsers, setPrevInitialUsers] =
    useState<AdminUserItem[]>(initialUsers);
  if (prevInitialUsers !== initialUsers) {
    setPrevInitialUsers(initialUsers);
    setUsers(initialUsers);
  }
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "suspended"
  >("all");
  const [roleFilter, setRoleFilter] = useState<"all" | "contributor" | "admin">(
    "all",
  );
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  const selectedUser = useMemo(
    () => (selectedId ? users.find((u) => u.id === selectedId) ?? null : null),
    [selectedId, users],
  );

  useEffect(() => {
    if (!selectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId]);

  const stats = useMemo(() => {
    const active = users.filter((u) => u.accountStatus === "active").length;
    const suspended = users.length - active;
    const totalSubmissions = users.reduce(
      (sum, u) => sum + u.suggestionsTotal,
      0,
    );
    return { total: users.length, active, suspended, totalSubmissions };
  }, [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== "all" && u.accountStatus !== statusFilter) {
        return false;
      }
      if (roleFilter !== "all" && u.role !== roleFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        (u.email?.toLowerCase().includes(q) ?? false) ||
        u.id.toLowerCase().includes(q)
      );
    });
  }, [roleFilter, search, statusFilter, users]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  async function refreshUsers(): Promise<boolean> {
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      if (!res.ok) return false;
      const payload = (await res.json()) as { users?: AdminUserItem[] };
      if (!Array.isArray(payload.users)) return false;
      setUsers(payload.users);
      router.refresh();
      return true;
    } catch {
      return false;
    }
  }

  async function handleAccountAction(
    user: AdminUserItem,
    action: "suspend" | "reactivate",
  ) {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          reason: action === "suspend" ? suspendReason.trim() : "",
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok) {
        throw new Error(
          payload?.error || "Could not update user account status.",
        );
      }

      setSuspendReason("");
      const refreshed = await refreshUsers();
      setFeedback({
        tone: refreshed ? "ok" : "error",
        text: refreshed
          ? action === "suspend"
            ? `${user.displayName} has been suspended and blocked from signing in.`
            : `${user.displayName}'s account has been reactivated.`
          : "Account updated, but refreshing the list failed. Click Refresh to view the latest status.",
      });
    } catch (err) {
      setFeedback({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not update user account status.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  function openUser(user: AdminUserItem) {
    setSelectedId(user.id);
    setSuspendReason(user.suspendedReason ?? "");
    setFeedback(null);
  }

  return (
    <div className="space-y-5">
      {missingMigration && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Migration required for account suspension</p>
            <p className="mt-0.5 text-amber-900">
              Run <code className="font-mono">supabase/migrations/0005_admin_dashboard.sql</code>{" "}
              to store suspension reasons and timestamps on <code className="font-mono">public.profiles</code>.
            </p>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-espresso/12 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-espresso/60">
            <span>Registered users</span>
            <Users className="size-4 text-espresso/45" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-espresso">
            {stats.total.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-espresso/12 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-espresso/60">
            <span>Active accounts</span>
            <UserCheck className="size-4 text-emerald-700" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-emerald-800">
            {stats.active.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-espresso/12 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-espresso/60">
            <span>Suspended accounts</span>
            <UserX className="size-4 text-rose-700" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-rose-800">
            {stats.suspended.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-espresso/12 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-espresso/60">
            <span>User submissions</span>
            <Inbox className="size-4 text-caramel-ink" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-espresso">
            {stats.totalSubmissions.toLocaleString()}
          </p>
        </div>
      </section>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-espresso/12 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-espresso/45" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or user ID..."
              aria-label="Search registered users"
              className="w-64 max-w-full rounded-lg border border-espresso/15 bg-[#faf7f2] py-1.5 pr-3 pl-8 text-xs text-espresso placeholder:text-espresso/45 focus:border-caramel focus:bg-white focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg border border-espresso/12 bg-[#faf7f2] p-0.5">
            {(["all", "active", "suspended"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setStatusFilter(status);
                  setPage(1);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition ${
                  statusFilter === status
                    ? "bg-espresso text-white"
                    : "text-espresso/70 hover:text-espresso"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(
                e.target.value as "all" | "contributor" | "admin",
              );
              setPage(1);
            }}
            className="rounded-lg border border-espresso/15 bg-white px-2.5 py-1.5 text-xs font-medium text-espresso focus:border-caramel focus:outline-none"
          >
            <option value="all">All roles</option>
            <option value="contributor">Contributors</option>
            <option value="admin">Admins</option>
          </select>
        </div>

        <p className="text-xs text-espresso/55">
          Showing {filtered.length.toLocaleString()} of{" "}
          {users.length.toLocaleString()} users
        </p>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-espresso/12 bg-white">
        {paginated.length === 0 ? (
          <div className="p-10 text-center text-xs text-espresso/60">
            No users match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-espresso/10 bg-[#faf7f2] text-[11px] font-semibold uppercase tracking-wide text-espresso/55">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Submissions</th>
                  <th className="px-4 py-3 text-right">Saved</th>
                  <th className="px-4 py-3">Joined / Last sign-in</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-espresso/8">
                {paginated.map((user) => {
                  const isSelf = user.id === currentActorId;
                  return (
                    <tr
                      key={user.id}
                      onClick={() => openUser(user)}
                      className="cursor-pointer transition hover:bg-[#faf7f2]/80"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-espresso/10 font-display text-xs font-bold text-espresso">
                            {user.avatarUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={user.avatarUrl}
                                alt=""
                                className="size-full object-cover"
                              />
                            ) : (
                              user.displayName.slice(0, 1).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 truncate font-semibold text-espresso">
                              <span className="truncate">{user.displayName}</span>
                              {isSelf && (
                                <span className="rounded bg-espresso/10 px-1.5 py-0.5 text-[10px] font-medium text-espresso">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[11px] text-espresso/55">
                              {user.email || user.id.slice(0, 12)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            user.role === "admin"
                              ? "border-amber-200 bg-amber-50 text-caramel-ink"
                              : "border-espresso/12 bg-stone-50 text-espresso/75"
                          }`}
                        >
                          {user.role === "admin" ? "Developer" : "Contributor"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            user.accountStatus === "suspended"
                              ? "border-rose-200 bg-rose-50 text-rose-800"
                              : "border-emerald-200 bg-emerald-50 text-emerald-800"
                          }`}
                        >
                          {user.accountStatus === "suspended"
                            ? "Suspended"
                            : "Active"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <span className="font-semibold text-espresso">
                          {user.suggestionsTotal}
                        </span>
                        {user.suggestionsPending > 0 && (
                          <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                            {user.suggestionsPending} pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-espresso/75">
                        {user.savedCount}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-espresso/65">
                        <p>{formatDate(user.createdAt)}</p>
                        <p className="text-espresso/45">
                          Last: {formatDate(user.lastSignInAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openUser(user);
                          }}
                          className="rounded-lg border border-espresso/15 bg-white px-2.5 py-1 text-xs font-semibold text-espresso hover:bg-espresso/5"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-espresso/10 px-4 py-3 text-xs">
            <span className="text-espresso/60">
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-espresso/15 px-2.5 py-1 font-semibold text-espresso disabled:opacity-40"
              >
                <ChevronLeft className="size-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-espresso/15 px-2.5 py-1 font-semibold text-espresso disabled:opacity-40"
              >
                Next
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* User Inspection & Moderation Drawer */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-espresso/35 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Manage ${selectedUser.displayName}`}
          onClick={() => setSelectedId(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col bg-[#faf7f2] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-espresso/12 bg-white px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-display text-lg font-bold text-espresso">
                    {selectedUser.displayName}
                  </h2>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                      selectedUser.accountStatus === "suspended"
                        ? "border-rose-200 bg-rose-50 text-rose-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {selectedUser.accountStatus === "suspended"
                      ? "Suspended"
                      : "Active"}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-espresso/60">
                  {selectedUser.email || "No email on profile"}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-espresso/45">
                  ID: {selectedUser.id}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close user drawer"
                onClick={() => setSelectedId(null)}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-espresso/60 hover:bg-espresso/5 hover:text-espresso"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {feedback && (
                <div
                  role="status"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    feedback.tone === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {/* Account Stats */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-espresso/10 bg-white p-3">
                  <p className="text-[11px] text-espresso/55">Submissions</p>
                  <p className="mt-1 font-display text-lg font-bold tabular-nums text-espresso">
                    {selectedUser.suggestionsTotal}
                  </p>
                  <p className="text-[11px] text-emerald-800">
                    {selectedUser.acceptedEdits} accepted
                  </p>
                </div>
                <div className="rounded-xl border border-espresso/10 bg-white p-3">
                  <p className="text-[11px] text-espresso/55">Saved cafés</p>
                  <p className="mt-1 flex items-center gap-1 font-display text-lg font-bold tabular-nums text-espresso">
                    <Bookmark className="size-4 text-caramel-ink" />
                    {selectedUser.savedCount}
                  </p>
                </div>
                <div className="rounded-xl border border-espresso/10 bg-white p-3">
                  <p className="text-[11px] text-espresso/55">Trust level</p>
                  <p className="mt-1 font-display text-lg font-bold tabular-nums text-espresso">
                    Lv. {selectedUser.trustLevel}
                  </p>
                  <p className="text-[11px] capitalize text-espresso/55">
                    {selectedUser.role}
                  </p>
                </div>
              </div>

              {/* Timestamps */}
              <div className="rounded-xl border border-espresso/10 bg-white p-4 text-xs">
                <dl className="grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-espresso/50">Joined</dt>
                    <dd className="mt-0.5 font-medium text-espresso">
                      {formatDateTime(selectedUser.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-espresso/50">Last sign-in</dt>
                    <dd className="mt-0.5 font-medium text-espresso">
                      {formatDateTime(selectedUser.lastSignInAt)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Account Access Moderation */}
              <div className="rounded-xl border border-espresso/12 bg-white p-4">
                <div className="flex items-center gap-2">
                  {selectedUser.accountStatus === "suspended" ? (
                    <ShieldAlert className="size-4 text-rose-700" />
                  ) : (
                    <ShieldCheck className="size-4 text-emerald-700" />
                  )}
                  <h3 className="text-xs font-bold uppercase tracking-wide text-espresso">
                    Account status &amp; access
                  </h3>
                </div>

                {selectedUser.accountStatus === "suspended" ? (
                  <div className="mt-3 space-y-3">
                    <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-900">
                      <p className="font-semibold">Account currently suspended</p>
                      {selectedUser.suspendedReason && (
                        <p className="mt-1">
                          Reason: {selectedUser.suspendedReason}
                        </p>
                      )}
                      {selectedUser.suspendedAt && (
                        <p className="mt-1 text-[11px] text-rose-800/80">
                          Suspended on {formatDateTime(selectedUser.suspendedAt)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        handleAccountAction(selectedUser, "reactivate")
                      }
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {submitting && (
                        <Loader2 className="size-3.5 animate-spin" />
                      )}
                      Reactivate account
                    </button>
                  </div>
                ) : selectedUser.id === currentActorId ? (
                  <p className="mt-2.5 text-xs text-espresso/60">
                    This is your currently signed-in developer account. Self-suspension is disabled to prevent locking yourself out.
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    <label className="block">
                      <span className="text-xs font-medium text-espresso/75">
                        Suspension reason (recorded in audit log)
                      </span>
                      <input
                        type="text"
                        value={suspendReason}
                        onChange={(e) => setSuspendReason(e.target.value)}
                        placeholder="e.g., Repeated spam or duplicate submissions"
                        maxLength={400}
                        className="mt-1.5 w-full rounded-lg border border-espresso/15 bg-[#faf7f2] px-3 py-2 text-xs text-espresso placeholder:text-espresso/45 focus:border-caramel focus:bg-white focus:outline-none"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        handleAccountAction(selectedUser, "suspend")
                      }
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-800 disabled:opacity-50"
                    >
                      {submitting && (
                        <Loader2 className="size-3.5 animate-spin" />
                      )}
                      Suspend account
                    </button>
                    <p className="text-[11px] text-espresso/50">
                      Suspending blocks future sign-ins in Supabase Auth and prevents new café suggestions.
                    </p>
                  </div>
                )}
              </div>

              {/* Recent User Submissions */}
              <div className="rounded-xl border border-espresso/12 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-espresso">
                    Recent submissions ({selectedUser.recentSubmissions.length})
                  </h3>
                  <Link
                    href="/admin/suggestions"
                    className="text-xs font-semibold text-caramel-ink hover:text-espresso"
                  >
                    Open queue
                  </Link>
                </div>

                {selectedUser.recentSubmissions.length === 0 ? (
                  <p className="mt-3 text-xs text-espresso/55">
                    This user has not submitted any café suggestions yet.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-espresso/8">
                    {selectedUser.recentSubmissions.map((sub) => (
                      <li
                        key={sub.id}
                        className="flex items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-espresso">
                            {sub.cafeName}
                          </p>
                          <p className="text-[11px] text-espresso/55">
                            {sub.type.replaceAll("_", " ")} ·{" "}
                            {formatDate(sub.createdAt)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${submissionPillClass(sub.status)}`}
                        >
                          {sub.status.replaceAll("_", " ")}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
