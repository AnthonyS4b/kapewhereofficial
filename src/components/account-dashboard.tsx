"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  LogOut,
  MapPin,
  Plus,
  Shield,
  Trash2,
} from "lucide-react";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { OsmStatusBadge } from "@/components/osm-status-badge";
import type { AuthUserSummary } from "@/lib/auth";
import { signOutUser, useAuthSession } from "@/lib/auth-client";
import { getOsmOpenStatus } from "@/lib/nearby";
import {
  clearSavedCafes,
  removeSavedCafe,
  useSavedCafes,
  type SavedCafe,
} from "@/lib/saved-cafes";

export interface ProfileSummary {
  role: string;
  trustLevel: number;
  acceptedEdits: number;
}

export interface SubmissionSummary {
  id: string;
  type: string;
  cafeName: string;
  address: string;
  status: string;
  adminNote: string | null;
  createdAt: string;
}

interface AccountDashboardProps {
  initialUser: AuthUserSummary | null;
  profile: ProfileSummary | null;
  submissions: SubmissionSummary[];
}

function statusPill(status: string) {
  switch (status) {
    case "approved":
      return {
        label: "Approved",
        classes: "border-emerald-200 bg-emerald-50 text-emerald-800",
      };
    case "needs_info":
      return {
        label: "Needs info",
        classes: "border-amber-200 bg-amber-50 text-amber-900",
      };
    case "rejected":
      return {
        label: "Not accepted",
        classes: "border-rose-200 bg-rose-50 text-rose-800",
      };
    default:
      return {
        label: "Pending review",
        classes: "border-stone-200 bg-stone-100 text-espresso/75",
      };
  }
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function buildSavedHref(item: SavedCafe): string {
  if (item.kind === "curated" && item.slug) return `/cafes/${item.slug}`;
  const params = new URLSearchParams({
    focus: item.id,
    lat: String(item.lat),
    lng: String(item.lng),
    label: item.city || item.name,
  });
  return `/explore?${params.toString()}`;
}

export default function AccountDashboard({
  initialUser,
  profile,
  submissions,
}: AccountDashboardProps) {
  const router = useRouter();
  const auth = useAuthSession();
  const savedCafes = useSavedCafes();
  const [signingOut, setSigningOut] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNow(new Date()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const user = auth.user ?? (auth.loading ? initialUser : null);

  async function handleSignOut() {
    setSigningOut(true);
    await signOutUser();
    router.refresh();
    setSigningOut(false);
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-3.5 py-6 sm:px-4 sm:py-10">
      {/* Profile Card */}
      <div className="rounded-2xl border border-espresso/10 bg-white p-4 shadow-sm sm:p-6">
        {user ? (
          <div>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3.5">
                {user.avatarUrl ? (
                  <Image
                    src={user.avatarUrl}
                    alt={user.name}
                    width={52}
                    height={52}
                    className="size-12 shrink-0 rounded-full border border-espresso/10 object-cover sm:size-13"
                  />
                ) : (
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-espresso font-display text-lg font-bold text-cream sm:size-13">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="break-words font-display text-xl font-bold leading-tight text-espresso sm:text-2xl">
                      {user.name}
                    </h1>
                    {profile?.role === "admin" && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-caramel/30 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-caramel-ink">
                        <Shield className="size-3" />
                        Admin
                      </span>
                    )}
                  </div>
                  {user.email && (
                    <p className="mt-0.5 truncate text-xs text-espresso/60">
                      {user.email}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
                className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-espresso/15 bg-white px-3.5 text-xs font-semibold text-espresso/80 transition hover:border-espresso/30 hover:text-espresso disabled:opacity-60 sm:w-auto"
              >
                <LogOut className="size-3.5" />
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-espresso/10 pt-4 sm:gap-3">
              <div className="flex flex-col justify-between rounded-xl border border-espresso/8 bg-stone-50/75 px-2 py-2.5 text-center sm:px-3.5 sm:text-left">
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-espresso/55">
                  Saved
                </dt>
                <dd className="mt-1 font-mono text-base font-bold text-espresso sm:text-lg">
                  {savedCafes.length}
                </dd>
              </div>
              <div className="flex flex-col justify-between rounded-xl border border-espresso/8 bg-stone-50/75 px-2 py-2.5 text-center sm:px-3.5 sm:text-left">
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-espresso/55">
                  Suggested
                </dt>
                <dd className="mt-1 font-mono text-base font-bold text-espresso sm:text-lg">
                  {submissions.length}
                </dd>
              </div>
              <div className="flex flex-col justify-between rounded-xl border border-espresso/8 bg-stone-50/75 px-2 py-2.5 text-center sm:px-3.5 sm:text-left">
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-espresso/55">
                  Accepted
                </dt>
                <dd className="mt-1 font-mono text-base font-bold text-espresso sm:text-lg">
                  {profile?.acceptedEdits ?? 0}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
                Your KapeWhere account
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-espresso sm:text-3xl">
                Sync saved spots &amp; contributions
              </h1>
              <p className="mt-1 max-w-lg text-sm text-espresso/65">
                Sign in with Google to keep your saved cafes backed up across
                devices and track review updates on cafes you suggest.
              </p>
            </div>
            <GoogleSignInButton
              nextPath="/me"
              className="w-full shrink-0 sm:w-auto"
            />
          </div>
        )}
      </div>

      {/* Saved Cafes Section */}
      <section className="mt-5 rounded-2xl border border-espresso/10 bg-white p-4 shadow-sm sm:mt-6 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-espresso sm:text-xl">
              <Bookmark className="size-4 shrink-0 text-caramel" />
              <span>Saved cafes ({user ? savedCafes.length : 0})</span>
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-espresso/60">
              {user
                ? "Synced with your Google account across sessions and devices."
                : "Sign in with Google above to save cafes and sync across devices."}
            </p>
          </div>
          {user && savedCafes.length > 0 && (
            <button
              type="button"
              onClick={clearSavedCafes}
              className="mt-1 shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-espresso/60 transition hover:bg-stone-100 hover:text-espresso"
            >
              Clear all
            </button>
          )}
        </div>

        {!user ? (
          <div className="mt-4 rounded-xl border border-dashed border-espresso/15 bg-stone-50/70 p-5 text-center sm:p-6">
            <p className="text-sm font-medium text-espresso/75">
              Google sign-in is required to bookmark cafes.
            </p>
            <p className="mt-1 text-xs text-espresso/55">
              Once signed in, any spot you bookmark will appear here.
            </p>
          </div>
        ) : savedCafes.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-espresso/15 bg-stone-50/70 p-5 text-center sm:p-6">
            <p className="text-sm font-medium text-espresso/75">
              You haven&apos;t bookmarked any cafes yet.
            </p>
            <Link
              href="/explore"
              className="mt-3 inline-flex h-9 items-center rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
            >
              Explore cafes nearby
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {savedCafes.map((item) => {
              const osmStatus =
                item.kind === "osm"
                  ? getOsmOpenStatus(item.openingHours, now)
                  : null;
              return (
                <div
                  key={item.id}
                  className="flex min-w-0 items-start justify-between gap-2.5 overflow-hidden rounded-xl border border-espresso/10 bg-stone-50/50 p-3.5 transition hover:border-espresso/25 hover:bg-white"
                >
                  <Link
                    href={buildSavedHref(item)}
                    className="block min-w-0 flex-1"
                  >
                    <p className="truncate font-display text-base font-bold text-espresso">
                      {item.name}
                    </p>
                    <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-espresso/60">
                      <MapPin className="size-3 shrink-0 text-caramel" />
                      <span className="min-w-0 flex-1 truncate">
                        {item.address}
                        {item.city ? `, ${item.city}` : ""}
                      </span>
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {osmStatus && <OsmStatusBadge status={osmStatus} />}
                      <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold text-caramel-ink">
                        Open route
                        <ExternalLink className="size-3" />
                      </span>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => removeSavedCafe(item.id)}
                    aria-label={`Remove ${item.name} from saved`}
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-espresso/45 transition hover:bg-stone-200/70 hover:text-espresso"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Contribution History */}
      <section className="mt-5 rounded-2xl border border-espresso/10 bg-white p-4 shadow-sm sm:mt-6 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-espresso sm:text-xl">
              <CheckCircle2 className="size-4 shrink-0 text-caramel" />
              <span>My suggestions</span>
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-espresso/60">
              Cafe additions and schedule/detail corrections submitted while
              signed in.
            </p>
          </div>
          <Link
            href="/suggest"
            className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso transition hover:border-espresso/30 sm:w-auto"
          >
            <Plus className="size-3.5 text-caramel" />
            Suggest a cafe
          </Link>
        </div>

        {!user ? (
          <p className="mt-4 text-xs text-espresso/65">
            Sign in with Google to view your submitted cafe suggestions and
            approval status.
          </p>
        ) : submissions.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-espresso/15 bg-stone-50/70 p-5 text-center sm:p-6">
            <Clock className="mx-auto size-6 text-espresso/30" />
            <p className="mt-2 text-sm font-medium text-espresso/75">
              No suggestions submitted while signed in yet.
            </p>
            <p className="mt-1 text-xs text-espresso/55">
              Next time you spot missing hours or a new neighborhood coffee
              shop, send a tip while signed in to track it here.
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-espresso/8 rounded-xl border border-espresso/10">
            {submissions.map((item) => {
              const badge = statusPill(item.status);
              return (
                <li
                  key={item.id}
                  className="flex min-w-0 flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-display text-sm font-bold text-espresso">
                      {item.cafeName}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-espresso/60">
                      {item.address}
                    </p>
                    {item.adminNote && (
                      <p className="mt-1.5 break-words rounded-lg bg-stone-50 px-2.5 py-1.5 text-[11px] text-espresso/75">
                        Moderator note: {item.adminNote}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
                    {item.createdAt && (
                      <span className="font-mono text-[11px] text-espresso/50">
                        {formatDate(item.createdAt)}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.classes}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
