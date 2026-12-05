import { connection } from "next/server";
import { Suspense } from "react";
import AdminAnalyticsView from "@/components/admin/analytics-view";
import { requireAdminOrNotFound } from "@/lib/admin-auth";
import { loadAdminAnalyticsData } from "@/lib/admin-data";

export const metadata = {
  title: "Analytics & Reports",
};

export default function AdminAnalyticsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-14 animate-pulse rounded-xl border border-espresso/10 bg-white" />
          <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-xl border border-espresso/10 bg-white"
              />
            ))}
          </div>
          <div className="h-80 animate-pulse rounded-xl border border-espresso/10 bg-white" />
        </div>
      }
    >
      <AdminAnalyticsContent />
    </Suspense>
  );
}

async function AdminAnalyticsContent() {
  await connection();
  const { adminClient } = await requireAdminOrNotFound();
  const data = await loadAdminAnalyticsData(adminClient, "daily");
  return <AdminAnalyticsView initialData={data} />;
}
