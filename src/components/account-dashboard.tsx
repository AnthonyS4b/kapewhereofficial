"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Clock,
  Compass,
  LogOut,
  Plus,
  Search,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import type { AuthUserSummary } from "@/lib/auth";
import { signOutUser, useAuthSession } from "@/lib/auth-client";
import {
  buildExploreFocusUrl,
  buildSuggestUrlFromNearby,
  getOsmOpenStatus,
  rememberFocusedNearbyCafe,
  type OsmOpenStatus,
} from "@/lib/nearby";
import {
  clearSavedCafes,
  removeSavedCafe,
  restoreSavedCafes,
  savedCafeToFallbackNearby,
  useSavedCafes,
  type SavedCafe,
} from "@/lib/saved-cafes";

const SAVED_STATUS_TEXT: Record<OsmOpenStatus["state"], string> = {
  open: "text-emerald-700 dark:text-emerald-400",
  closed: "text-rose-600 dark:text-rose-400",
  unavailable: "text-espresso/60 dark:text-[#9c8f80]",
  unknown: "text-amber-700 dark:text-amber-400",
};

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
        classes:
          "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/50 dark:bg-emerald-950/60 dark:text-emerald-300",
      };
    case "needs_info":
      return {
        label: "Needs info",
        classes:
          "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/60 dark:text-amber-300",
      };
    case "rejected":
      return {
        label: "Not accepted",
        classes:
          "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/50 dark:bg-rose-950/60 dark:text-rose-300",
      };
    default:
      return {
        label: "Pending review",
        classes:
          "border-stone-200 bg-stone-100 text-espresso/75 dark:border-white/14 dark:bg-[#251d17] dark:text-[#b8a998]",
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
  return buildExploreFocusUrl(
    savedCafeToFallbackNearby(item),
    item.city || item.name,
  );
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
  const [savedQuery, setSavedQuery] = useState("");
  const [mobileTab, setMobileTab] = useState<"saved" | "suggestions">("saved");
  const [removedUndo, setRemovedUndo] = useState<{
    label: string;
    entries: ReadonlyArray<{ cafe: SavedCafe; index: number }>;
  } | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNow(new Date()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!removedUndo) return;
    const timer = window.setTimeout(() => setRemovedUndo(null), 8000);
    return () => window.clearTimeout(timer);
  }, [removedUndo]);

  const user = auth.user ?? (auth.loading ? initialUser : null);

  const filteredSaved = useMemo(() => {
    const needle = savedQuery.trim().toLowerCase();
    if (!needle) return savedCafes;
    return savedCafes.filter((item) =>
      [item.name, item.address, item.city]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [savedCafes, savedQuery]);

  async function handleSignOut() {
    setSigningOut(true);
    await signOutUser();
    router.refresh();
    setSigningOut(false);
  }

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-6xl px-3.5 py-6 sm:px-4 sm:py-14">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 rounded-2xl border border-espresso/14 bg-white p-5 shadow-[0_10px_24px_-12px_rgba(35,26,18,0.14)] dark:border-white/12 dark:bg-[#191410] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] sm:gap-8 sm:p-10 sm:shadow-[5px_5px_0_0_rgba(35,26,18,0.06)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-espresso dark:text-[#f5efe6] sm:text-4xl">
              Sync your cafe shortlist and contributions
            </h1>
            <p className="mt-3 max-w-[54ch] text-sm leading-6 text-espresso/70 dark:text-[#b8a998] sm:text-base">
              You can browse, filter, and get walking directions on KapeWhere as
              a guest. Sign in with Google when you want your saved cafes synced
              across devices or want to track review status on cafe updates you
              submit.
            </p>
            <ul className="mt-5 space-y-2 text-xs text-espresso/75 dark:text-[#b8a998] sm:text-sm">
              <li className="flex items-center gap-2">
                <Check className="size-4 shrink-0 text-caramel dark:text-amber-400" />
                Bookmark work-rated and OpenStreetMap cafes across devices
              </li>
              <li className="flex items-center gap-2">
                <Check className="size-4 shrink-0 text-caramel dark:text-amber-400" />
                Submit missing hours, outlet counts, and new neighborhood spots
              </li>
              <li className="flex items-center gap-2">
                <Check className="size-4 shrink-0 text-caramel dark:text-amber-400" />
                View moderator notes and approval updates in one place
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-espresso/12 bg-[#faf7f2] p-6 dark:border-white/12 dark:bg-[#251d17]">
            <h2 className="font-display text-lg font-bold text-espresso dark:text-[#f5efe6]">
              Sign in with Google
            </h2>
            <p className="mt-1 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
              One-tap sign-in. No separate password or extra profile forms.
            </p>
            <div className="mt-4 space-y-2.5">
              <GoogleSignInButton nextPath="/me" className="w-full" />
              <Link
                href="/explore"
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/35 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30"
              >
                <Compass className="size-3.5 text-caramel dark:text-amber-400" />
                Continue browsing as a guest
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-3.5 py-5 sm:px-4 sm:py-10">
      {/* Account Identity & Summary Header */}
      <div className="rounded-2xl border border-espresso/14 bg-white p-4 dark:border-white/12 dark:bg-[#191410] sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            {user.avatarUrl ? (
              <Image
                src={user.avatarUrl}
                alt={user.name}
                width={52}
                height={52}
                className="size-12 shrink-0 rounded-full border border-espresso/15 object-cover dark:border-white/15 sm:size-13"
              />
            ) : (
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-espresso font-display text-lg font-bold text-cream dark:bg-amber-400 dark:text-[#14100d] sm:size-13">
                {user.name.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-display text-lg font-bold leading-tight text-espresso dark:text-[#f5efe6] sm:text-2xl">
                  {user.name}
                </h1>
                {profile?.role === "admin" && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-caramel/30 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-caramel-ink dark:border-amber-400/35 dark:bg-amber-950/60 dark:text-amber-300">
                    <Shield className="size-3" />
                    Admin
                  </span>
                )}
              </div>
              {user.email && (
                <p className="mt-0.5 truncate text-xs text-espresso/60 dark:text-[#b8a998]">
                  {user.email}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            className="hidden h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-espresso/15 bg-transparent px-3.5 text-xs font-semibold text-espresso/75 transition hover:border-espresso/30 hover:bg-espresso/[0.04] hover:text-espresso disabled:opacity-60 dark:border-white/15 dark:text-[#c7b9a8] dark:hover:border-white/25 dark:hover:bg-white/[0.06] dark:hover:text-[#f5efe6] sm:inline-flex"
          >
            <LogOut className="size-3.5" />
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 divide-x divide-espresso/10 border-t border-espresso/10 pt-3.5 dark:divide-white/10 dark:border-white/10 sm:mt-5 sm:pt-4">
          <div className="pr-2 sm:pr-3">
            <button
              type="button"
              onClick={() => setMobileTab("saved")}
              className="block w-full text-left lg:cursor-default"
            >
              <span className="block font-mono text-xl font-bold leading-none tabular-nums text-espresso dark:text-[#f5efe6]">
                {savedCafes.length}
              </span>
              <span className="mt-1 block whitespace-nowrap text-[11px] font-medium text-espresso/60 dark:text-[#b8a998] sm:text-xs">
                <span className="sm:hidden">Saved</span>
                <span className="hidden sm:inline">Saved cafes</span>
              </span>
            </button>
          </div>
          <div className="px-3 sm:px-5">
            <button
              type="button"
              onClick={() => setMobileTab("suggestions")}
              className="block w-full text-left lg:cursor-default"
            >
              <span className="block font-mono text-xl font-bold leading-none tabular-nums text-espresso dark:text-[#f5efe6]">
                {submissions.length}
              </span>
              <span className="mt-1 block whitespace-nowrap text-[11px] font-medium text-espresso/60 dark:text-[#b8a998] sm:text-xs">
                <span className="sm:hidden">Suggestions</span>
                <span className="hidden sm:inline">Suggestions sent</span>
              </span>
            </button>
          </div>
          <div className="pl-3 sm:pl-5">
            <span className="block font-mono text-xl font-bold leading-none tabular-nums text-espresso dark:text-[#f5efe6]">
              {profile?.acceptedEdits ?? 0}
            </span>
            <span className="mt-1 block whitespace-nowrap text-[11px] font-medium text-espresso/60 dark:text-[#b8a998] sm:text-xs">
              <span className="sm:hidden">Accepted</span>
              <span className="hidden sm:inline">Accepted edits</span>
            </span>
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-between border-t border-espresso/10 pt-3 dark:border-white/10 sm:hidden">
          <span className="text-[11px] text-espresso/50 dark:text-[#9c8f80]">
            Synced with Google
          </span>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-espresso/14 px-3 text-xs font-medium text-espresso/75 transition active:scale-95 disabled:opacity-60 dark:border-white/14 dark:text-[#c7b9a8] dark:active:bg-white/10"
          >
            <LogOut className="size-3.5" />
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>

      {/* Mobile Segmented Tab Switcher */}
      <div
        role="tablist"
        aria-label="Account sections"
        className="mt-4 grid grid-cols-2 gap-1 rounded-2xl border border-espresso/12 bg-white/85 p-1 backdrop-blur-sm dark:border-white/12 dark:bg-[#191410] lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "saved"}
          onClick={() => setMobileTab("saved")}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition active:scale-[0.98] ${
            mobileTab === "saved"
              ? "bg-espresso text-cream shadow-sm dark:bg-amber-400 dark:text-[#14100d]"
              : "text-espresso/70 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
          }`}
        >
          <span>Saved cafés</span>
          <span
            className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
              mobileTab === "saved"
                ? "bg-cream/20 text-cream dark:bg-[#14100d]/15 dark:text-[#14100d]"
                : "bg-espresso/10 text-espresso/75 dark:bg-white/10 dark:text-[#d8cdc0]"
            }`}
          >
            {savedCafes.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "suggestions"}
          onClick={() => setMobileTab("suggestions")}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition active:scale-[0.98] ${
            mobileTab === "suggestions"
              ? "bg-espresso text-cream shadow-sm dark:bg-amber-400 dark:text-[#14100d]"
              : "text-espresso/70 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
          }`}
        >
          <span>Suggestions</span>
          <span
            className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
              mobileTab === "suggestions"
                ? "bg-cream/20 text-cream dark:bg-[#14100d]/15 dark:text-[#14100d]"
                : "bg-espresso/10 text-espresso/75 dark:bg-white/10 dark:text-[#d8cdc0]"
            }`}
          >
            {submissions.length}
          </span>
        </button>
      </div>

      {/* Main Two-Column Workspace */}
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-5 sm:mt-6 sm:gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-start">
        {/* Left: Saved Cafes Shortlist */}
        <section
          className={`min-w-0 rounded-2xl border border-espresso/14 bg-white p-4 dark:border-white/12 dark:bg-[#191410] sm:p-6 ${
            mobileTab === "saved" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-espresso dark:text-[#f5efe6] sm:text-xl">
                <Bookmark className="size-4 shrink-0 text-caramel dark:text-amber-400" />
                <span>Saved cafés ({savedCafes.length})</span>
              </h2>
              <p className="mt-0.5 text-xs text-espresso/60 dark:text-[#b8a998]">
                Synced across your signed-in sessions and devices.
              </p>
            </div>

            {savedCafes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const snapshot = savedCafes.map((cafe, index) => ({
                    cafe,
                    index,
                  }));
                  clearSavedCafes();
                  setSavedQuery("");
                  setRemovedUndo({
                    label: `Cleared ${snapshot.length} saved café${snapshot.length === 1 ? "" : "s"}`,
                    entries: snapshot,
                  });
                }}
                className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-espresso/65 transition hover:bg-espresso/[0.06] hover:text-espresso active:scale-95 dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
              >
                Clear all
              </button>
            )}
          </div>

          {savedCafes.length >= 4 && (
            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-espresso/45 dark:text-[#b8a998]" />
              <input
                value={savedQuery}
                onChange={(event) => setSavedQuery(event.target.value)}
                placeholder="Filter saved cafes by name or city"
                aria-label="Filter saved cafes"
                className="h-10 w-full rounded-xl border border-espresso/14 bg-[#faf7f2]/80 pl-9 pr-9 text-xs text-espresso outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:bg-white focus:ring-3 focus:ring-caramel/15 dark:border-white/14 dark:bg-[#231c16] dark:text-[#f5efe6] dark:placeholder:text-[#9c8f80] dark:focus:border-amber-400 dark:focus:bg-[#231c16]"
              />
              {savedQuery && (
                <button
                  type="button"
                  onClick={() => setSavedQuery("")}
                  aria-label="Clear saved filter"
                  className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-espresso/45 hover:bg-espresso/5 hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          )}

          {removedUndo && (
            <div
              role="status"
              className="mt-3.5 flex items-center justify-between gap-3 rounded-xl bg-[#f4efe6] px-3.5 py-2.5 text-xs dark:bg-[#251d17]"
            >
              <span className="truncate font-medium text-espresso dark:text-[#f5efe6]">
                {removedUndo.label}
              </span>
              <button
                type="button"
                onClick={() => {
                  restoreSavedCafes(removedUndo.entries);
                  setRemovedUndo(null);
                }}
                className="shrink-0 font-bold text-caramel-ink transition hover:underline dark:text-amber-400"
              >
                Undo
              </button>
            </div>
          )}

          {savedCafes.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-espresso/16 bg-[#faf7f2]/80 p-6 text-center dark:border-white/14 dark:bg-[#231c16]">
              <p className="text-sm font-semibold text-espresso/85 dark:text-[#f5efe6]">
                You haven&apos;t saved any cafés yet
              </p>
              <p className="mt-1 text-xs text-espresso/60 dark:text-[#b8a998]">
                Tap the bookmark icon on any café card or map pin to build your
                shortlist.
              </p>
              <Link
                href="/explore"
                className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
              >
                <Compass className="size-3.5 text-amber-300 dark:text-[#14100d]" />
                Explore cafés nearby
              </Link>
            </div>
          ) : filteredSaved.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-espresso/16 bg-[#faf7f2]/80 p-5 text-center dark:border-white/14 dark:bg-[#231c16]">
              <p className="text-xs font-medium text-espresso/75 dark:text-[#b8a998]">
                No saved cafés match &ldquo;{savedQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setSavedQuery("")}
                className="mt-2 text-xs font-semibold text-caramel-ink underline underline-offset-2 dark:text-amber-400"
              >
                Show all saved cafés
              </button>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredSaved.map((item) => {
                const osmFallback =
                  item.kind === "osm" ? savedCafeToFallbackNearby(item) : null;
                const liveStatus = getOsmOpenStatus(item.openingHours, now);
                const statusTextClass = SAVED_STATUS_TEXT[liveStatus.state];
                const suggestHref = osmFallback
                  ? buildSuggestUrlFromNearby(osmFallback)
                  : null;
                const locationLine =
                  item.address &&
                  item.city &&
                  !item.address.toLowerCase().includes(item.city.toLowerCase())
                    ? `${item.address}, ${item.city}`
                    : item.address || item.city;

                return (
                  <article
                    key={item.id}
                    className="flex min-w-0 flex-col justify-between rounded-2xl border border-espresso/12 bg-[#faf7f2]/65 p-4 transition hover:border-espresso/25 hover:bg-white dark:border-white/10 dark:bg-[#221b15] dark:hover:border-white/20 dark:hover:bg-[#282019]"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <Link
                        href={buildSavedHref(item)}
                        onClick={() => {
                          if (osmFallback) rememberFocusedNearbyCafe(osmFallback);
                        }}
                        className="block min-w-0 flex-1"
                      >
                        <h3 className="truncate font-display text-[15px] font-bold leading-snug text-espresso hover:text-caramel-ink dark:text-[#f5efe6] dark:hover:text-amber-400">
                          {item.name}
                        </h3>
                        {locationLine && (
                          <p className="mt-0.5 truncate text-xs text-espresso/60 dark:text-[#b8a998]">
                            {locationLine}
                          </p>
                        )}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          const originalIndex = savedCafes.findIndex(
                            (entry) => entry.id === item.id,
                          );
                          removeSavedCafe(item.id);
                          setRemovedUndo({
                            label: `Removed ${item.name}`,
                            entries: [
                              {
                                cafe: item,
                                index: originalIndex >= 0 ? originalIndex : 0,
                              },
                            ],
                          });
                        }}
                        aria-label={`Remove ${item.name} from saved`}
                        className="-mr-1 -mt-1 grid size-9 shrink-0 place-items-center rounded-full text-espresso/45 transition hover:bg-espresso/[0.06] hover:text-espresso active:scale-92 dark:text-[#b8a998]/80 dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-espresso/10 pt-2.5 text-xs dark:border-white/10">
                      <div className="flex items-center gap-2">
                        {item.kind === "curated" && !item.openingHours ? (
                          <span className="font-medium text-emerald-700 dark:text-emerald-400">
                            Work-rated
                          </span>
                        ) : (
                          <span className={`font-medium ${statusTextClass}`}>
                            {liveStatus.label}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        {suggestHref && (
                          <Link
                            href={suggestHref}
                            className="font-medium text-espresso/65 transition hover:text-caramel-ink dark:text-[#b8a998] dark:hover:text-amber-400"
                          >
                            Add specs
                          </Link>
                        )}
                        <Link
                          href={buildSavedHref(item)}
                          onClick={() => {
                            if (osmFallback) rememberFocusedNearbyCafe(osmFallback);
                          }}
                          className="inline-flex items-center gap-1 font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                        >
                          Open
                          <ArrowUpRight className="size-3.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Contribution History */}
        <section
          className={`rounded-2xl border border-espresso/14 bg-white p-4 dark:border-white/12 dark:bg-[#191410] sm:p-6 ${
            mobileTab === "suggestions" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-espresso dark:text-[#f5efe6] sm:text-xl">
                My suggestions ({submissions.length})
              </h2>
              <p className="mt-0.5 text-xs text-espresso/60 dark:text-[#b8a998]">
                Cafés and schedule edits you submitted for review.
              </p>
            </div>
            {submissions.length > 0 && (
              <Link
                href="/suggest"
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-espresso/16 bg-white px-3 text-xs font-semibold text-espresso transition hover:border-espresso/35 dark:border-white/16 dark:bg-[#231c16] dark:text-[#f5efe6] dark:hover:border-white/30"
              >
                <Plus className="size-3.5 text-caramel dark:text-amber-400" />
                Suggest
              </Link>
            )}
          </div>

          {submissions.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-espresso/16 bg-[#faf7f2]/80 p-6 text-center dark:border-white/14 dark:bg-[#231c16]">
              <Clock className="mx-auto size-5 text-espresso/35 dark:text-[#b8a998]/60" />
              <p className="mt-2 text-sm font-semibold text-espresso/85 dark:text-[#f5efe6]">
                No suggestions submitted yet
              </p>
              <p className="mt-1 text-xs leading-5 text-espresso/60 dark:text-[#b8a998]">
                Spot outdated hours or a reliable study café? Send a tip to help
                keep the map current.
              </p>
              <Link
                href="/suggest"
                className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
              >
                <Plus className="size-3.5 text-amber-300 dark:text-[#14100d]" />
                Suggest a café
              </Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-espresso/10 border-t border-espresso/12 dark:divide-white/10 dark:border-white/12">
              {submissions.map((item) => {
                const badge = statusPill(item.status);
                const typeLabel = item.type === "edit" ? "Edit" : "New cafe";
                return (
                  <li key={item.id} className="py-3.5 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="break-words font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                            {item.cafeName}
                          </p>
                          <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-espresso/65 dark:bg-[#251d17] dark:text-[#b8a998]">
                            {typeLabel}
                          </span>
                        </div>
                        {item.address && (
                          <p className="mt-0.5 truncate text-xs text-espresso/60 dark:text-[#b8a998]">
                            {item.address}
                          </p>
                        )}
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    {item.adminNote && (
                      <p className="mt-2 break-words rounded-lg bg-[#faf7f2] px-2.5 py-1.5 text-xs text-espresso/75 dark:bg-[#251d17] dark:text-[#d8cdc0]">
                        Moderator note: {item.adminNote}
                      </p>
                    )}

                    {item.createdAt && (
                      <p className="mt-1.5 font-mono text-[11px] text-espresso/50 dark:text-[#b8a998]/70">
                        Submitted {formatDate(item.createdAt)}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
