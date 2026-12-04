import { connection } from "next/server";
import { Suspense } from "react";
import AdminLogsView from "@/components/admin/logs-view";
import { requireAdminOrNotFound } from "@/lib/admin-auth";
import { loadAdminReportsAndLogs } from "@/lib/admin-data";

export const metadata = {
  title: "Reports & Activity Logs",
};

export default function AdminLogsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-12 w-72 animate-pulse rounded-xl border border-espresso/10 bg-white" />
          <div className="h-96 animate-pulse rounded-xl border border-espresso/10 bg-white" />
        </div>
      }
    >
      <AdminLogsContent />
    </Suspense>
  );
}

async function AdminLogsContent() {
  await connection();
  const { adminClient } = await requireAdminOrNotFound();
  const { reports, auditLogs, schemaWarnings } =
    await loadAdminReportsAndLogs(adminClient);
  return (
    <AdminLogsView
      initialReports={reports}
      initialAuditLogs={auditLogs}
      schemaWarnings={schemaWarnings}
    />
  );
}
