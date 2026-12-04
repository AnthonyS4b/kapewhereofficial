import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import AccountDashboard, {
  type ProfileSummary,
  type SubmissionSummary,
} from "@/components/account-dashboard";
import DitherBackground from "@/components/dither-background";
import { extractAuthUser } from "@/lib/auth";
import { getServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Account & Saved Cafes",
  description:
    "View your synced cafe shortlist and community suggestion history on KapeWhere.",
};

interface RawSuggestionRow {
  id: string;
  type: string;
  status: string;
  admin_note: string | null;
  created_at: string;
  payload: Record<string, unknown> | null;
}

function AccountFallback() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <div className="h-32 animate-pulse rounded-xl border border-espresso/12 bg-white/80 dark:border-white/12 dark:bg-[#1c1612]" />
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div className="h-64 animate-pulse rounded-xl border border-espresso/12 bg-white/80 dark:border-white/12 dark:bg-[#1c1612]" />
        <div className="h-64 animate-pulse rounded-xl border border-espresso/12 bg-white/80 dark:border-white/12 dark:bg-[#1c1612]" />
      </div>
    </div>
  );
}

export default function MePage() {
  return (
    <div className="relative min-h-[65vh] overflow-hidden">
      <DitherBackground variant="subtle" />
      <div className="relative">
        <Suspense fallback={<AccountFallback />}>
          <MeContent />
        </Suspense>
      </div>
    </div>
  );
}

async function MeContent() {
  await connection();
  const supabase = await getServerClient();
  if (!supabase) {
    return (
      <AccountDashboard initialUser={null} profile={null} submissions={[]} />
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <AccountDashboard initialUser={null} profile={null} submissions={[]} />
    );
  }

  let profile: ProfileSummary | null = null;
  let submissions: SubmissionSummary[] = [];

  try {
    const [{ data: profileRow }, { data: suggestionRows }] = await Promise.all([
      supabase
        .from("profiles")
        .select("role, trust_level, accepted_edits")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("suggestions")
        .select("id, type, status, admin_note, created_at, payload")
        .eq("submitted_by", user.id)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    if (profileRow) {
      profile = {
        role: String(profileRow.role ?? "contributor"),
        trustLevel: Number(profileRow.trust_level ?? 0),
        acceptedEdits: Number(profileRow.accepted_edits ?? 0),
      };
    }

    submissions = ((suggestionRows ?? []) as RawSuggestionRow[]).map((row) => {
      const payload = row.payload ?? {};
      return {
        id: row.id,
        type: row.type,
        cafeName:
          typeof payload.name === "string" ? payload.name : "Cafe suggestion",
        address: typeof payload.address === "string" ? payload.address : "",
        status: row.status,
        adminNote: row.admin_note,
        createdAt: row.created_at,
      };
    });
  } catch {
    // Gracefully show user metadata & local bookmarks if DB queries fail.
  }

  return (
    <AccountDashboard
      initialUser={extractAuthUser(user)}
      profile={profile}
      submissions={submissions}
    />
  );
}
