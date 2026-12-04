import { connection } from "next/server";
import { Suspense } from "react";
import AdminOverviewView from "@/components/admin/overview-view";
import { requireAdminOrNotFound } from "@/lib/admin-auth";
import { loadAdminOverviewData } from "@/lib/admin-data";

export const metadata = {
  title: "Overview",
};

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <AdminOverviewContent />
    </Suspense>
  );
}

async function AdminOverviewContent() {
  await connection();
  const { adminClient } = await requireAdminOrNotFound();
  const data = await loadAdminOverviewData(adminClient);
  return <AdminOverviewView data={data} />;
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-xl border border-espresso/10 bg-white"
          />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-xl border border-espresso/10 bg-white" />
    </div>
  );
}
