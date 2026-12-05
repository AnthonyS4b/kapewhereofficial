import { connection } from "next/server";
import { Suspense } from "react";
import AdminUsersView from "@/components/admin/users-view";
import { requireAdminOrNotFound } from "@/lib/admin-auth";
import { loadAdminUsers } from "@/lib/admin-data";

export const metadata = {
  title: "User Management",
};

export default function AdminUsersPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-xl border border-espresso/10 bg-white"
              />
            ))}
          </div>
          <div className="h-96 animate-pulse rounded-xl border border-espresso/10 bg-white" />
        </div>
      }
    >
      <AdminUsersContent />
    </Suspense>
  );
}

async function AdminUsersContent() {
  await connection();
  const { adminClient, actor } = await requireAdminOrNotFound();
  const { users, missingMigration } = await loadAdminUsers(adminClient);
  return (
    <AdminUsersView
      initialUsers={users}
      missingMigration={missingMigration}
      currentActorId={actor.id}
    />
  );
}
