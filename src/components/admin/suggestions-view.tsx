"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImageIcon,
  Loader2,
  MapPin,
  Search,
  X,
} from "lucide-react";
import type { AdminSuggestionItem } from "@/lib/admin-data";
import { safeHttpUrl } from "@/lib/admin-validation";

const PAGE_SIZE = 12;

interface ReviewFormState {
  name: string;
  addressLine: string;
  barangay: string;
  city: string;
  lat: string;
  lng: string;
  opensAt: string;
  closesAt: string;
  is24h: boolean;
  priceBand: string;
  wifiMbps: string;
  outletCoverage: "none" | "some" | "most";
  noiseLevel: "quiet" | "moderate" | "lively";
  facebookUrl: string;
  description: string;
  adminNote: string;
}

function buildReviewForm(item: AdminSuggestionItem): ReviewFormState {
  const existing = item.type === "edit" ? item.targetCafe : null;

  const suggestedOutlet =
    item.outletCoverage === "none" ||
    item.outletCoverage === "some" ||
    item.outletCoverage === "most"
      ? item.outletCoverage
      : null;
  const suggestedNoise =
    item.noiseLevel === "quiet" ||
    item.noiseLevel === "moderate" ||
    item.noiseLevel === "lively"
      ? item.noiseLevel
      : null;

  if (existing) {
    return {
      name: item.name && item.name !== "Unnamed cafe" ? item.name : existing.name,
      addressLine: item.address || existing.addressLine,
      barangay: existing.barangay,
      city: item.city || existing.city,
      lat:
        item.lat !== null
          ? String(item.lat)
          : Number.isFinite(existing.lat)
            ? String(existing.lat)
            : "",
      lng:
        item.lng !== null
          ? String(item.lng)
          : Number.isFinite(existing.lng)
            ? String(existing.lng)
            : "",
      opensAt: existing.opensAt ?? "08:00",
      closesAt: existing.closesAt ?? "21:00",
      is24h: existing.is24h,
      priceBand: String(existing.priceBand || 2),
      wifiMbps:
        item.wifiMbps !== null
          ? String(item.wifiMbps)
          : existing.wifiMbps !== null
            ? String(existing.wifiMbps)
            : "",
      outletCoverage: suggestedOutlet ?? existing.outletCoverage,
      noiseLevel: suggestedNoise ?? existing.noiseLevel,
      facebookUrl: item.facebookUrl ?? existing.facebookUrl ?? "",
      description: existing.description,
      adminNote: item.adminNote ?? "",
    };
  }

  return {
    name: item.name,
    addressLine: item.address,
    barangay: "",
    city: item.city || "",
    lat: item.lat !== null ? String(item.lat) : "",
    lng: item.lng !== null ? String(item.lng) : "",
    opensAt: "08:00",
    closesAt: "21:00",
    is24h: false,
    priceBand: "2",
    wifiMbps: item.wifiMbps !== null ? String(item.wifiMbps) : "",
    outletCoverage: suggestedOutlet ?? "some",
    noiseLevel: suggestedNoise ?? "moderate",
    facebookUrl: item.facebookUrl ?? "",
    description: item.notes ?? "",
    adminNote: item.adminNote ?? "",
  };
}

function statusBadge(status: AdminSuggestionItem["status"]) {
  switch (status) {
    case "approved":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "rejected":
      return "border-rose-200 bg-rose-50 text-rose-800";
    case "needs_info":
      return "border-amber-200 bg-amber-50 text-amber-900";
    default:
      return "border-espresso/20 bg-stone-100 text-espresso";
  }
}

function formatStatus(status: AdminSuggestionItem["status"]): string {
  if (status === "needs_info") return "Needs info";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatType(type: AdminSuggestionItem["type"]): string {
  switch (type) {
    case "new_cafe":
      return "New café";
    case "edit":
      return "Edit";
    case "closed":
      return "Closure";
    case "duplicate":
      return "Duplicate";
  }
}

export default function AdminSuggestionsView({
  initialSuggestions,
}: {
  initialSuggestions: AdminSuggestionItem[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<AdminSuggestionItem[]>(initialSuggestions);
  const [prevInitial, setPrevInitial] =
    useState<AdminSuggestionItem[]>(initialSuggestions);
  if (prevInitial !== initialSuggestions) {
    setPrevInitial(initialSuggestions);
    setItems(initialSuggestions);
  }
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [form, setForm] = useState<ReviewFormState | null>(null);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [geocoding, setGeocoding] = useState(false);
  const drawerBodyRef = useRef<HTMLDivElement | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
    slug?: string | null;
  } | null>(null);

  useEffect(() => {
    if (feedback && drawerBodyRef.current) {
      drawerBodyRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [feedback]);

  const activeItem = useMemo(
    () => items.find((s) => s.id === activeId) ?? null,
    [activeId, items],
  );

  useEffect(() => {
    if (!activeId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeId]);

  const counts = useMemo(() => {
    let pending = 0;
    let needsInfo = 0;
    let approved = 0;
    let rejected = 0;
    let duplicates = 0;
    for (const s of items) {
      if (s.status === "pending") pending += 1;
      else if (s.status === "needs_info") needsInfo += 1;
      else if (s.status === "approved") approved += 1;
      else if (s.status === "rejected") rejected += 1;

      const matchesActiveStatus =
        statusFilter === "all" || s.status === statusFilter;
      const matchesActiveType =
        typeFilter === "all" || s.type === typeFilter;
      if (matchesActiveStatus && matchesActiveType && s.duplicates.length > 0) {
        duplicates += 1;
      }
    }
    return { pending, needsInfo, approved, rejected, duplicates };
  }, [items, statusFilter, typeFilter]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (duplicatesOnly && item.duplicates.length === 0) return false;
      if (!needle) return true;
      return [
        item.name,
        item.address,
        item.city,
        item.submitter.name,
        item.submitter.email ?? "",
        item.notes ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [duplicatesOnly, items, search, statusFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function openReview(item: AdminSuggestionItem) {
    setActiveId(item.id);
    setForm(buildReviewForm(item));
    setFeedback(null);
  }

  async function refreshList() {
    const res = await fetch("/api/admin/suggestions", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { suggestions?: AdminSuggestionItem[] };
      if (Array.isArray(json.suggestions)) {
        setItems(json.suggestions);
      }
    }
    router.refresh();
  }

  async function handleGeocode() {
    if (!form) return;
    const query = [form.name, form.addressLine, form.city]
      .filter(Boolean)
      .join(", ")
      .slice(0, 160);
    if (query.trim().length < 2) return;
    setGeocoding(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/geocode?q=${encodeURIComponent(query)}&track=0`,
      );
      const json = (await res.json()) as { lat?: number; lng?: number; error?: string };
      if (!res.ok || typeof json.lat !== "number" || typeof json.lng !== "number") {
        setFeedback({
          tone: "error",
          text: json.error || "Could not locate coordinates for that address.",
        });
        return;
      }
      setForm((prev) =>
        prev
          ? {
              ...prev,
              lat: json.lat!.toFixed(6),
              lng: json.lng!.toFixed(6),
            }
          : prev,
      );
      setFeedback({ tone: "ok", text: "Coordinates populated from OpenStreetMap." });
    } catch {
      setFeedback({ tone: "error", text: "Geocoding request failed." });
    } finally {
      setGeocoding(false);
    }
  }

  async function handleModerate(action: "approve" | "reject" | "needs_info") {
    if (!activeItem || !form) return;
    if (activeItem.status === "approved") {
      setFeedback({
        tone: "error",
        text: "This suggestion has already been approved and processed.",
      });
      return;
    }

    setSubmitting(action);
    setFeedback(null);

    const isPublishableForm =
      activeItem.type === "new_cafe" || activeItem.type === "edit";
    const parsedLat = form.lat.trim() ? Number(form.lat.trim()) : undefined;
    const parsedLng = form.lng.trim() ? Number(form.lng.trim()) : undefined;
    const parsedWifi = form.wifiMbps.trim() ? Number(form.wifiMbps.trim()) : null;

    if (
      action === "approve" &&
      activeItem.type === "new_cafe" &&
      (parsedLat === undefined ||
        parsedLng === undefined ||
        !Number.isFinite(parsedLat) ||
        !Number.isFinite(parsedLng))
    ) {
      setFeedback({
        tone: "error",
        text: "Provide valid latitude and longitude (or click Lookup coordinates) before publishing.",
      });
      setSubmitting(null);
      return;
    }

    try {
      const res = await fetch(`/api/admin/suggestions/${activeItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          adminNote: form.adminNote,
          ...(action === "approve" && isPublishableForm
            ? {
                publishOverrides: {
                  name: form.name,
                  addressLine: form.addressLine,
                  barangay: form.barangay.trim() ? form.barangay.trim() : null,
                  city: form.city || "Metro Manila",
                  ...(parsedLat !== undefined &&
                  parsedLng !== undefined &&
                  Number.isFinite(parsedLat) &&
                  Number.isFinite(parsedLng)
                    ? { lat: parsedLat, lng: parsedLng }
                    : {}),
                  description: form.description,
                  opensAt: form.is24h ? null : form.opensAt || null,
                  closesAt: form.is24h ? null : form.closesAt || null,
                  is24h: form.is24h,
                  priceBand: Number(form.priceBand) || 2,
                  wifiMbps:
                    parsedWifi !== null && Number.isFinite(parsedWifi)
                      ? parsedWifi
                      : null,
                  outletCoverage: form.outletCoverage,
                  noiseLevel: form.noiseLevel,
                  facebookUrl: form.facebookUrl.trim()
                    ? form.facebookUrl.trim()
                    : null,
                },
              }
            : {}),
        }),
      });

      const json = (await res.json()) as {
        ok?: boolean;
        slug?: string | null;
        error?: string;
        issues?: Record<string, string[] | undefined>;
      };

      if (!res.ok) {
        const firstIssue = json.issues
          ? Object.values(json.issues).flat().find(Boolean)
          : undefined;
        setFeedback({
          tone: "error",
          text: firstIssue
            ? `${json.error || "Invalid input"} (${firstIssue})`
            : json.error || "Moderation request failed.",
        });
        return;
      }

      await refreshList();
      const approveText =
        activeItem.type === "closed"
          ? "Approved and marked the café listing as permanently closed."
          : activeItem.type === "duplicate"
            ? "Confirmed as duplicate (no new listing created)."
            : activeItem.type === "edit"
              ? "Approved and applied updates to the live café listing."
              : "Approved and published to live public listings.";

      setFeedback({
        tone: "ok",
        text:
          action === "approve"
            ? approveText
            : action === "reject"
              ? "Suggestion rejected."
              : "Marked as needing more information.",
        slug: json.slug ?? null,
      });
    } catch {
      setFeedback({ tone: "error", text: "Network error while saving review." });
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Status Summary Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "pending", label: "Pending", count: counts.pending },
            { key: "needs_info", label: "Needs info", count: counts.needsInfo },
            { key: "approved", label: "Approved", count: counts.approved },
            { key: "rejected", label: "Rejected", count: counts.rejected },
            { key: "all", label: "All", count: items.length },
          ] as const
        ).map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition ${
                active
                  ? "border-espresso bg-espresso text-cream"
                  : "border-espresso/15 bg-white text-espresso/75 hover:border-espresso/30 hover:text-espresso"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  active ? "text-amber-300" : "text-espresso/50"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          aria-pressed={duplicatesOnly}
          onClick={() => {
            setDuplicatesOnly((prev) => !prev);
            setPage(1);
          }}
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
            duplicatesOnly
              ? "border-amber-400 bg-amber-50 text-amber-950"
              : "border-espresso/15 bg-white text-espresso/75 hover:border-espresso/30"
          }`}
        >
          <AlertTriangle className="size-3.5 text-caramel" />
          Possible duplicates
          <span className="font-mono text-[11px] tabular-nums">
            ({counts.duplicates})
          </span>
        </button>
      </div>

      {/* Search & Type Filter */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-espresso/45" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search café name, street, city, or submitter"
            className="h-10 w-full rounded-lg border border-espresso/15 bg-white pl-9 pr-8 text-sm text-espresso outline-none focus:border-caramel focus:ring-3 focus:ring-caramel/15"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center text-espresso/45 hover:text-espresso"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by submission type"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded-lg border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso outline-none focus:border-caramel"
        >
          <option value="all">All types</option>
          <option value="new_cafe">New cafés</option>
          <option value="edit">Edits</option>
          <option value="closed">Closures</option>
          <option value="duplicate">Duplicate reports</option>
        </select>
      </div>

      {/* Suggestions Table */}
      <div className="overflow-hidden rounded-xl border border-espresso/12 bg-white">
        {paged.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-display text-base font-bold text-espresso">
              No suggestions match these filters
            </p>
            <p className="mt-1 text-xs text-espresso/60">
              Try switching status tabs or clearing your search query.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-espresso/12 bg-[#f4efe6]/70 text-espresso/65">
                  <th className="px-4 py-3 font-semibold">Café</th>
                  <th className="px-3 py-3 font-semibold">Type</th>
                  <th className="px-3 py-3 font-semibold">Duplicates</th>
                  <th className="px-3 py-3 font-semibold">Submitter</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Submitted</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-espresso/8">
                {paged.map((item) => {
                  const highDup = item.duplicates.some(
                    (d) => d.confidence === "high",
                  );
                  return (
                    <tr
                      key={item.id}
                      className="transition hover:bg-stone-50/80"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-2.5">
                          <div className="min-w-0">
                            <p className="font-semibold text-espresso">
                              {item.name}
                            </p>
                            <p className="mt-0.5 max-w-xs truncate text-[11px] text-espresso/60">
                              {item.address}
                              {item.city ? `, ${item.city}` : ""}
                            </p>
                            {item.photos.length > 0 && (
                              <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-caramel-ink">
                                <ImageIcon className="size-3" />
                                {item.photos.length}{" "}
                                {item.photos.length === 1 ? "photo" : "photos"}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-espresso/80">
                          {formatType(item.type)}
                        </span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {item.duplicates.length > 0 ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              highDup
                                ? "border-rose-200 bg-rose-50 text-rose-800"
                                : "border-amber-200 bg-amber-50 text-amber-900"
                            }`}
                          >
                            <AlertTriangle className="size-3" />
                            {item.duplicates.length}{" "}
                            {highDup ? "high" : "possible"}
                          </span>
                        ) : (
                          <span className="text-[11px] text-espresso/40">
                            None
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-espresso">
                          {item.submitter.name}
                        </p>
                        {item.submitter.email && (
                          <p className="max-w-[160px] truncate text-[11px] text-espresso/55">
                            {item.submitter.email}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusBadge(item.status)}`}
                        >
                          {formatStatus(item.status)}
                        </span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-mono text-[11px] text-espresso/60">
                        {new Date(item.createdAt).toLocaleDateString("en-PH", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          timeZone: "Asia/Manila",
                        })}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openReview(item)}
                          className="inline-flex h-8 items-center rounded-lg border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso transition hover:border-espresso hover:bg-espresso hover:text-cream"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-espresso/10 px-4 py-3 text-xs text-espresso/65">
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-espresso/15 bg-white px-2.5 font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="size-3.5" />
                Prev
              </button>
              <span className="px-2 font-mono text-[11px]">
                {safePage}/{totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-espresso/15 bg-white px-2.5 font-semibold disabled:opacity-40"
              >
                Next
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Review Slide-Over Drawer */}
      {activeItem && form && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Review ${activeItem.name}`}
          className="fixed inset-0 z-50 flex justify-end"
        >
          <div
            aria-hidden="true"
            onClick={() => setActiveId(null)}
            className="fixed inset-0 bg-espresso/35 backdrop-blur-[1px]"
          />
          <div className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-espresso/12 px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusBadge(activeItem.status)}`}
                  >
                    {formatStatus(activeItem.status)}
                  </span>
                  <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-espresso/75">
                    {formatType(activeItem.type)}
                  </span>
                </div>
                <h2 className="mt-1.5 truncate font-display text-xl font-bold text-espresso">
                  {activeItem.name}
                </h2>
                <p className="text-xs text-espresso/60">
                  Submitted by <strong>{activeItem.submitter.name}</strong>
                  {activeItem.submitter.email ? ` (${activeItem.submitter.email})` : ""} ·{" "}
                  {activeItem.submitter.acceptedEdits} accepted edits
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveId(null)}
                aria-label="Close review drawer"
                className="grid size-9 shrink-0 place-items-center rounded-lg text-espresso/55 hover:bg-stone-100 hover:text-espresso"
              >
                <X className="size-4" />
              </button>
            </div>

            <div
              ref={drawerBodyRef}
              className="flex-1 space-y-5 overflow-y-auto px-5 py-5"
            >
              {feedback && (
                <div
                  role="status"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                    feedback.tone === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                      : "border-rose-200 bg-rose-50 text-rose-900"
                  }`}
                >
                  <p className="font-medium">{feedback.text}</p>
                  {feedback.slug && (
                    <Link
                      href={`/cafes/${feedback.slug}`}
                      target="_blank"
                      className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-800 underline underline-offset-2"
                    >
                      Open live listing
                      <ExternalLink className="size-3" />
                    </Link>
                  )}
                </div>
              )}

              {/* Duplicate Detection Panel */}
              {activeItem.duplicates.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                    <AlertTriangle className="size-4 text-caramel" />
                    Potential duplicate submissions detected (
                    {activeItem.duplicates.length})
                  </div>
                  <ul className="mt-2.5 space-y-2">
                    {activeItem.duplicates.map((dup) => (
                      <li
                        key={`${dup.kind}-${dup.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200/80 bg-white px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-espresso">
                            {dup.name}{" "}
                            <span className="font-normal text-espresso/55">
                              ({dup.kind === "cafe" ? "Existing café" : "Peer suggestion"} ·{" "}
                              {dup.status})
                            </span>
                          </p>
                          <p className="truncate text-[11px] text-espresso/60">
                            {dup.address}
                            {dup.city ? `, ${dup.city}` : ""}
                          </p>
                          <p className="mt-0.5 text-[11px] font-medium text-caramel-ink">
                            {dup.reasons.join(" · ")}
                          </p>
                        </div>
                        {dup.slug && (
                          <Link
                            href={`/cafes/${dup.slug}`}
                            target="_blank"
                            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-caramel-ink hover:underline"
                          >
                            View
                            <ExternalLink className="size-3" />
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Linked Community Photos & Evidence */}
              {(activeItem.photos.length > 0 || activeItem.evidenceUrls.length > 0) && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold text-espresso">
                    Photos &amp; proof links
                  </h3>
                  {activeItem.photos.length > 0 && (
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {activeItem.photos.map((photo) => (
                        <a
                          key={photo.id}
                          href={photo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group relative aspect-video overflow-hidden rounded-lg border border-espresso/12 bg-stone-100"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photo.url}
                            alt={photo.caption || activeItem.name}
                            className="h-full w-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                  {activeItem.evidenceUrls.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {activeItem.evidenceUrls
                        .map((rawUrl) => safeHttpUrl(rawUrl))
                        .filter((u): u is string => u !== null)
                        .map((safeUrl) => (
                          <a
                            key={safeUrl}
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-espresso/15 bg-stone-50 px-3 py-1.5 text-xs font-medium text-caramel-ink hover:border-caramel"
                          >
                            <ExternalLink className="size-3" />
                            <span className="max-w-[260px] truncate">{safeUrl}</span>
                          </a>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {/* Editable Publish Form (only for new_cafe & edit suggestions) */}
              {activeItem.type === "closed" || activeItem.type === "duplicate" ? (
                <div className="space-y-3 rounded-xl border border-espresso/12 bg-[#faf7f2]/60 p-4">
                  <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
                    {activeItem.type === "closed" ? (
                      <p>
                        Approving this closure report marks{" "}
                        <strong>{activeItem.targetCafeName || activeItem.name}</strong>{" "}
                        as permanently closed in the public catalog. No new café will be
                        created.
                      </p>
                    ) : (
                      <p>
                        Confirming this duplicate report marks the submission approved
                        without creating a new café listing. Manage or archive any
                        duplicate café directly under{" "}
                        <Link
                          href="/admin/cafes"
                          className="font-semibold underline hover:text-caramel-ink"
                        >
                          Café Management
                        </Link>
                        .
                      </p>
                    )}
                  </div>

                  {activeItem.notes && (
                    <div className="rounded-lg border border-espresso/10 bg-white p-3 text-xs">
                      <p className="text-[11px] font-semibold text-espresso/60">
                        Contributor notes
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-espresso">
                        {activeItem.notes}
                      </p>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="sug-mod-note-simple"
                      className="mb-1 block text-[11px] font-semibold text-espresso/70"
                    >
                      Moderator note (visible to contributor on My Account)
                    </label>
                    <textarea
                      id="sug-mod-note-simple"
                      rows={2}
                      value={form.adminNote}
                      onChange={(e) =>
                        setForm((prev) =>
                          prev && { ...prev, adminNote: e.target.value },
                        )
                      }
                      placeholder="Optional note explaining approval, requested proof, or rejection reason"
                      className="w-full rounded-lg border border-espresso/18 bg-white px-3 py-2 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                </div>
              ) : (
              <div className="space-y-4 rounded-xl border border-espresso/12 bg-[#faf7f2]/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-espresso">
                      {activeItem.type === "edit"
                        ? "Updated listing details (pre-filled from live café)"
                        : "Listing details to publish"}
                    </h3>
                    {activeItem.type === "edit" && activeItem.notes && (
                      <p className="mt-0.5 text-[11px] text-espresso/65">
                        Contributor note: &ldquo;{activeItem.notes}&rdquo;
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={geocoding}
                    onClick={() => void handleGeocode()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-2.5 text-[11px] font-semibold text-espresso hover:border-caramel disabled:opacity-60"
                  >
                    {geocoding ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <MapPin className="size-3 text-caramel" />
                    )}
                    Lookup coordinates
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="sug-name" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Café name
                    </label>
                    <input
                      id="sug-name"
                      value={form.name}
                      onChange={(e) =>
                        setForm((prev) => prev && { ...prev, name: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="sug-address" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Street address
                    </label>
                    <input
                      id="sug-address"
                      value={form.addressLine}
                      onChange={(e) =>
                        setForm((prev) =>
                          prev && { ...prev, addressLine: e.target.value },
                        )
                      }
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="sug-city" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      City / municipality
                    </label>
                    <input
                      id="sug-city"
                      value={form.city}
                      onChange={(e) =>
                        setForm((prev) => prev && { ...prev, city: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="sug-barangay" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Barangay / neighborhood
                    </label>
                    <input
                      id="sug-barangay"
                      value={form.barangay}
                      onChange={(e) =>
                        setForm((prev) =>
                          prev && { ...prev, barangay: e.target.value },
                        )
                      }
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="sug-lat" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Latitude
                    </label>
                    <input
                      id="sug-lat"
                      value={form.lat}
                      onChange={(e) =>
                        setForm((prev) => prev && { ...prev, lat: e.target.value })
                      }
                      placeholder="14.5547"
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 font-mono text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="sug-lng" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Longitude
                    </label>
                    <input
                      id="sug-lng"
                      value={form.lng}
                      onChange={(e) =>
                        setForm((prev) => prev && { ...prev, lng: e.target.value })
                      }
                      placeholder="121.0244"
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 font-mono text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="sug-wifi" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Wi-Fi (Mbps)
                    </label>
                    <input
                      id="sug-wifi"
                      type="number"
                      value={form.wifiMbps}
                      onChange={(e) =>
                        setForm((prev) =>
                          prev && { ...prev, wifiMbps: e.target.value },
                        )
                      }
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="sug-outlets" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Power outlets
                    </label>
                    <select
                      id="sug-outlets"
                      value={form.outletCoverage}
                      onChange={(e) =>
                        setForm(
                          (prev) =>
                            prev && {
                              ...prev,
                              outletCoverage: e.target.value as
                                | "none"
                                | "some"
                                | "most",
                            },
                        )
                      }
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-2.5 text-xs text-espresso outline-none focus:border-caramel"
                    >
                      <option value="none">None</option>
                      <option value="some">Some seats</option>
                      <option value="most">Most seats</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="sug-noise" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Noise level
                    </label>
                    <select
                      id="sug-noise"
                      value={form.noiseLevel}
                      onChange={(e) =>
                        setForm(
                          (prev) =>
                            prev && {
                              ...prev,
                              noiseLevel: e.target.value as
                                | "quiet"
                                | "moderate"
                                | "lively",
                            },
                        )
                      }
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-2.5 text-xs text-espresso outline-none focus:border-caramel"
                    >
                      <option value="quiet">Quiet</option>
                      <option value="moderate">Moderate</option>
                      <option value="lively">Lively</option>
                    </select>
                  </div>
                  <div>
                    <span className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Opens / closes
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        aria-label="Opening time"
                        type="time"
                        disabled={form.is24h}
                        value={form.opensAt}
                        onChange={(e) =>
                          setForm((prev) =>
                            prev && { ...prev, opensAt: e.target.value },
                          )
                        }
                        className="h-9 flex-1 rounded-lg border border-espresso/18 bg-white px-2 font-mono text-xs disabled:opacity-50"
                      />
                      <input
                        aria-label="Closing time"
                        type="time"
                        disabled={form.is24h}
                        value={form.closesAt}
                        onChange={(e) =>
                          setForm((prev) =>
                            prev && { ...prev, closesAt: e.target.value },
                          )
                        }
                        className="h-9 flex-1 rounded-lg border border-espresso/18 bg-white px-2 font-mono text-xs disabled:opacity-50"
                      />
                    </div>
                    <label className="mt-1.5 inline-flex items-center gap-2 text-[11px] font-medium text-espresso/80">
                      <input
                        type="checkbox"
                        checked={form.is24h}
                        onChange={(e) =>
                          setForm((prev) =>
                            prev && { ...prev, is24h: e.target.checked },
                          )
                        }
                        className="size-3.5 rounded border-espresso/30 accent-espresso"
                      />
                      Open 24 hours
                    </label>
                  </div>
                  <div>
                    <label htmlFor="sug-price" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Price band
                    </label>
                    <select
                      id="sug-price"
                      value={form.priceBand}
                      onChange={(e) =>
                        setForm((prev) =>
                          prev && { ...prev, priceBand: e.target.value },
                        )
                      }
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-2.5 text-xs text-espresso outline-none focus:border-caramel"
                    >
                      <option value="1">₱ Budget</option>
                      <option value="2">₱₱ Mid-range</option>
                      <option value="3">₱₱₱ Specialty</option>
                      <option value="4">₱₱₱₱ Premium</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="sug-fb" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Facebook / social URL
                    </label>
                    <input
                      id="sug-fb"
                      type="url"
                      value={form.facebookUrl}
                      onChange={(e) =>
                        setForm((prev) =>
                          prev && { ...prev, facebookUrl: e.target.value },
                        )
                      }
                      placeholder="https://facebook.com/..."
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="sug-desc" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      {activeItem.type === "edit"
                        ? "Public café description"
                        : "Description / submitter notes"}
                    </label>
                    <textarea
                      id="sug-desc"
                      rows={3}
                      value={form.description}
                      onChange={(e) =>
                        setForm((prev) =>
                          prev && { ...prev, description: e.target.value },
                        )
                      }
                      className="w-full rounded-lg border border-espresso/18 bg-white px-3 py-2 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="sug-mod-note" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Moderator note (visible to contributor on My Account)
                    </label>
                    <textarea
                      id="sug-mod-note"
                      rows={2}
                      value={form.adminNote}
                      onChange={(e) =>
                        setForm((prev) =>
                          prev && { ...prev, adminNote: e.target.value },
                        )
                      }
                      placeholder="Optional note explaining approval, requested proof, or rejection reason"
                      className="w-full rounded-lg border border-espresso/18 bg-white px-3 py-2 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                </div>
              </div>
              )}
            </div>

            {/* Footer Moderation Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-espresso/12 bg-stone-50/80 px-5 py-3.5">
              {activeItem.status === "approved" ? (
                <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                    <Check className="size-4" />
                    Already approved
                    {activeItem.reviewerName
                      ? ` by ${activeItem.reviewerName}`
                      : ""}
                  </span>
                  <div className="flex items-center gap-2">
                    {activeItem.cafeId && (
                      <Link
                        href={`/admin/cafes?edit=${encodeURIComponent(activeItem.cafeId)}`}
                        className="inline-flex h-8 items-center rounded-lg border border-espresso/20 bg-white px-3 font-semibold text-espresso hover:bg-espresso/5"
                      >
                        Edit café
                      </Link>
                    )}
                    {activeItem.targetCafeSlug && (
                      <Link
                        href={`/cafes/${activeItem.targetCafeSlug}`}
                        target="_blank"
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-espresso px-3 font-semibold text-cream hover:bg-espresso/90"
                      >
                        View live
                        <ExternalLink className="size-3" />
                      </Link>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={submitting !== null}
                      onClick={() => void handleModerate("reject")}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-50 disabled:opacity-60"
                    >
                      {submitting === "reject" && (
                        <Loader2 className="size-3.5 animate-spin" />
                      )}
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={submitting !== null}
                      onClick={() => void handleModerate("needs_info")}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso/80 transition hover:border-espresso/35 disabled:opacity-60"
                    >
                      {submitting === "needs_info" && (
                        <Loader2 className="size-3.5 animate-spin" />
                      )}
                      Needs info
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={submitting !== null || activeItem.status === "rejected"}
                    title={
                      activeItem.status === "rejected"
                        ? "Move back to Needs info before approving"
                        : undefined
                    }
                    onClick={() => void handleModerate("approve")}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 disabled:opacity-60"
                  >
                    {submitting === "approve" ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Check className="size-3.5 text-amber-300" />
                    )}
                    {activeItem.type === "closed"
                      ? "Approve & mark closed"
                      : activeItem.type === "duplicate"
                        ? "Confirm duplicate"
                        : activeItem.type === "edit"
                          ? "Approve & apply edit"
                          : "Approve & publish"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
