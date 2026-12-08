import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import AdminShell from "@/components/admin/admin-shell";
import { requireAdminOrNotFound } from "@/lib/admin-auth";

export const metadata: Metadata = {
  title: {
    default: "Developer Console",
    template: "%s · Developer Console",
  },
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AdminAuthorizedLayout>{children}</AdminAuthorizedLayout>
    </Suspense>
  );
}

async function AdminAuthorizedLayout({ children }: { children: ReactNode }) {
  await connection();
  const { actor, adminClient } = await requireAdminOrNotFound();

  const [pendingSuggestionsRes, openReportsRes, openSuggestionReportsRes] =
    await Promise.all([
      adminClient
        .from("suggestions")
        .select("id", { count: "exact", head: true })
        .in("status", ["pending", "needs_info"]),
      adminClient
        .from("cafe_reports")
        .select("id", { count: "exact", head: true })
        .in("status", ["open", "investigating"]),
      adminClient
        .from("suggestions")
        .select("id", { count: "exact", head: true })
        .in("type", ["edit", "closed", "duplicate"])
        .in("status", ["pending", "needs_info"]),
    ]);

  const openReportsCount =
    (openReportsRes.error ? 0 : (openReportsRes.count ?? 0)) +
    (openSuggestionReportsRes.error ? 0 : (openSuggestionReportsRes.count ?? 0));

  return (
    <AdminShell
      actor={actor}
      badges={{
        pendingSuggestions: pendingSuggestionsRes.count ?? 0,
        openReports: openReportsCount,
      }}
    >
      {children}
    </AdminShell>
  );
}
