import { connection } from "next/server";
import { Suspense } from "react";
import AdminSuggestionsView from "@/components/admin/suggestions-view";
import { requireAdminOrNotFound } from "@/lib/admin-auth";
import { loadAdminSuggestions } from "@/lib/admin-data";

export const metadata = {
  title: "Café Suggestions",
};

export default function AdminSuggestionsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-96 animate-pulse rounded-xl border border-espresso/10 bg-white" />
      }
    >
      <AdminSuggestionsContent />
    </Suspense>
  );
}

async function AdminSuggestionsContent() {
  await connection();
  const { adminClient } = await requireAdminOrNotFound();
  const suggestions = await loadAdminSuggestions(adminClient);
  return <AdminSuggestionsView initialSuggestions={suggestions} />;
}
