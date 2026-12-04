import { connection } from "next/server";
import { Suspense } from "react";
import AdminCafesView from "@/components/admin/cafes-view";
import { requireAdminOrNotFound } from "@/lib/admin-auth";
import { loadAdminCafes } from "@/lib/admin-data";

export const metadata = {
  title: "Café Management",
};

export default function AdminCafesPage() {
  return (
    <Suspense
      fallback={
        <div className="h-96 animate-pulse rounded-xl border border-espresso/10 bg-white" />
      }
    >
      <AdminCafesContent />
    </Suspense>
  );
}

async function AdminCafesContent() {
  await connection();
  const { adminClient } = await requireAdminOrNotFound();
  const cafes = await loadAdminCafes(adminClient);
  return <AdminCafesView initialCafes={cafes} />;
}
