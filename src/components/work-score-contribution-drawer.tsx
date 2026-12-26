"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Banknote,
  Check,
  Coffee,
  Laptop,
  Loader2,
  MapPin,
  Plug,
  Send,
  Users,
  Volume2,
  Wifi,
  X,
} from "lucide-react";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { useAuthSession } from "@/lib/auth-client";
import type { NearbyCafe } from "@/lib/nearby";
import { showToast } from "@/lib/toast";
import {
  laptopPolicyOptions,
  noiseOptions,
  outletOptions,
  suggestionSchema,
  wifiStatusOptions,
} from "@/lib/validation";
import {
  WORK_SCORE_TOTAL_FIELDS,
  countDraftFieldNotes,
  createEmptyContributionDraft,
  formatOsmWifiLabel,
  type ContributionDraftState,
  type WorkScoreFieldKey,
} from "@/lib/work-score-notes";

interface WorkScoreContributionDrawerProps {
  open: boolean;
  cafe: NearbyCafe;
  fullAddress: string;
  areaTitle: string | null;
  sharePath: string;
  suggestHref: string;
  focusField: WorkScoreFieldKey | null;
  submittedDraft: ContributionDraftState | null;
  hasPendingSubmission: boolean;
  onClose: () => void;
  onSubmitted: (draft: ContributionDraftState) => void;
}

const WIFI_CHOICES: Array<{ value: (typeof wifiStatusOptions)[number]; label: string }> = [
  { value: "available", label: "Has Wi-Fi" },
  { value: "none", label: "No Wi-Fi" },
  { value: "unsure", label: "Not sure" },
];

const OUTLET_CHOICES: Array<{ value: (typeof outletOptions)[number]; label: string }> = [
  { value: "most", label: "Most seats" },
  { value: "some", label: "Some seats" },
  { value: "none", label: "None" },
  { value: "unsure", label: "Not sure" },
];

const NOISE_CHOICES: Array<{ value: (typeof noiseOptions)[number]; label: string }> = [
  { value: "quiet", label: "Quiet" },
  { value: "moderate", label: "Moderate" },
  { value: "lively", label: "Lively" },
  { value: "unsure", label: "Not sure" },
];

const LAPTOP_CHOICES: Array<{ value: (typeof laptopPolicyOptions)[number]; label: string }> = [
  { value: "welcome", label: "Welcome" },
  { value: "limited", label: "Limited" },
  { value: "discouraged", label: "Discouraged" },
  { value: "unsure", label: "Not sure" },
];

const TIME_LIMIT_PRESETS = [
  { label: "No limit", value: "0" },
  { label: "2 hrs", value: "120" },
  { label: "3 hrs", value: "180" },
  { label: "4 hrs", value: "240" },
] as const;

function draftStorageKey(cafeId: string): string {
  return `kapewhere:drawer-draft:${cafeId}`;
}

function readStoredDraft(cafeId: string): ContributionDraftState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(draftStorageKey(cafeId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ContributionDraftState>;
    return {
      ...createEmptyContributionDraft(),
      ...parsed,
    };
  } catch {
    return null;
  }
}

function writeStoredDraft(cafeId: string, draft: ContributionDraftState) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(draftStorageKey(cafeId), JSON.stringify(draft));
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

function clearStoredDraft(cafeId: string) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(draftStorageKey(cafeId));
  } catch {
    // Ignore.
  }
}

function parseOptionalNumber(raw: string): { valid: boolean; value: number | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: null };
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return { valid: false, value: null };
  return { valid: true, value: parsed };
}

function pillButtonClass(active: boolean) {
  return `inline-flex h-9 items-center justify-center rounded-lg border px-3 text-xs font-semibold transition touch-manipulation ${
    active
      ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
      : "border-espresso/16 bg-[#faf7f2]/80 text-espresso/80 hover:border-espresso/35 hover:bg-white dark:border-white/14 dark:bg-[#251d17] dark:text-[#d8cdc0] dark:hover:border-white/30 dark:hover:text-[#f5efe6]"
  }`;
}

const inputClass =
  "h-10 w-full rounded-lg border border-espresso/18 bg-white px-3 text-sm text-espresso outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:ring-3 focus:ring-caramel/15 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70 dark:focus:border-amber-400 dark:focus:ring-amber-400/20";

export function WorkScoreContributionDrawer(
  props: WorkScoreContributionDrawerProps,
) {
  if (!props.open) return null;

  return (
    <WorkScoreContributionDrawerBody
      key={`${props.cafe.id}:${props.focusField ?? "default"}:${props.hasPendingSubmission ? "pending" : "open"}`}
      {...props}
    />
  );
}

function WorkScoreContributionDrawerBody({
  cafe,
  fullAddress,
  areaTitle,
  sharePath,
  suggestHref,
  focusField,
  submittedDraft,
  hasPendingSubmission,
  onClose,
  onSubmitted,
}: WorkScoreContributionDrawerProps) {
  const auth = useAuthSession();
  const osmWifiLabel = formatOsmWifiLabel(cafe);

  const [draft, setDraft] = useState<ContributionDraftState>(() => {
    const stored = readStoredDraft(cafe.id);
    if (stored) return stored;
    if (submittedDraft) return submittedDraft;
    const base = createEmptyContributionDraft();
    if (cafe.wifiTag) {
      base.wifiStatus =
        cafe.wifiTag.toLowerCase() === "no" ? "none" : "available";
    }
    return base;
  });

  const [addressInput, setAddressInput] = useState(
    () => cafe.address.trim() || fullAddress,
  );
  const [cityInput, setCityInput] = useState(
    () => cafe.city.trim() || areaTitle?.trim() || "",
  );
  const [highlightedField, setHighlightedField] =
    useState<WorkScoreFieldKey | null>(focusField);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [alreadyPendingConflict, setAlreadyPendingConflict] = useState(
    hasPendingSubmission,
  );

  // Body scroll lock & Escape handler while drawer is mounted.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown, { capture: true });
    };
  }, [onClose]);

  // Scroll cleanly to whichever field the user clicked to open the drawer.
  useEffect(() => {
    if (!focusField) return;
    const scrollTimer = window.setTimeout(() => {
      const target = document.getElementById(`contrib-field-${focusField}`);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    const clearTimer = window.setTimeout(() => {
      setHighlightedField((cur) => (cur === focusField ? null : cur));
    }, 2200);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusField]);

  function updateDraft(patch: Partial<ContributionDraftState>) {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      writeStoredDraft(cafe.id, next);
      return next;
    });
    setErrorMessage(null);
  }

  const filledCount = countDraftFieldNotes(draft);
  const needsLocationConfirm =
    (cafe.address.trim() || fullAddress).length < 5 ||
    (cafe.city.trim() || areaTitle?.trim() || "").length < 2;

  function sectionRing(key: WorkScoreFieldKey) {
    return highlightedField === key
      ? "ring-2 ring-caramel/50 bg-[#faf7f2] dark:ring-amber-400/55 dark:bg-[#231b15]"
      : "bg-white dark:bg-[#1c1612]";
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (filledCount === 0 && !draft.notes.trim()) {
      setErrorMessage(
        "Fill in at least one Work Score field note (or a reviewer note) before submitting.",
      );
      return;
    }

    const numericChecks: Array<[string, string]> = [
      [draft.wifiStatus === "available" ? draft.wifiMbps : "", "Wi-Fi speed"],
      [draft.minSpend, "Minimum spend"],
      [draft.timeLimitMins, "Time limit"],
      [draft.cheapestDrink, "Drink price"],
      [draft.seats, "Seat count"],
    ];

    for (const [raw, label] of numericChecks) {
      if (!parseOptionalNumber(raw).valid) {
        setErrorMessage(`Please enter a valid number for ${label}.`);
        return;
      }
    }

    const payload = {
      type: "new_cafe" as const,
      cafeSlug: "",
      spotKey: cafe.id,
      cafeName: cafe.name,
      address: addressInput.trim() || fullAddress,
      city: cityInput.trim() || areaTitle?.trim() || "Philippines",
      lat: cafe.lat,
      lng: cafe.lng,
      facebookUrl: cafe.website ?? "",
      wifiStatus: draft.wifiStatus,
      wifiMbps:
        draft.wifiStatus === "available"
          ? parseOptionalNumber(draft.wifiMbps).value
          : null,
      outletCoverage: draft.outletCoverage,
      noiseLevel: draft.noiseLevel,
      opensAt: "",
      closesAt: "",
      is24h: false,
      closedDays: [],
      cheapestDrink: parseOptionalNumber(draft.cheapestDrink).value,
      minSpend: parseOptionalNumber(draft.minSpend).value,
      laptopPolicy: draft.laptopPolicy,
      timeLimitMins: parseOptionalNumber(draft.timeLimitMins).value,
      aircon: cafe.aircon,
      seats: parseOptionalNumber(draft.seats).value,
      commuteNote: draft.commuteNote.trim(),
      notes: draft.notes.trim(),
      evidenceUrl: draft.evidenceUrl.trim(),
      photos: [],
      submitterName: auth.user?.name ?? "",
      submitterEmail: auth.user?.email ?? "",
    };

    const parsed = suggestionSchema.safeParse(payload);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setErrorMessage(
        firstIssue?.message ?? "Please check the highlighted values and try again.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        if (res.status === 409) {
          setAlreadyPendingConflict(true);
        }
        setErrorMessage(
          json.error ?? "Could not save your field notes. Please try again.",
        );
        return;
      }

      clearStoredDraft(cafe.id);
      showToast({
        id: `work-score:${cafe.id}`,
        tone: "success",
        title: "Field notes submitted",
        description: `${cafe.name} · ${filledCount} ${filledCount === 1 ? "note" : "notes"} queued for review`,
        durationMs: 3600,
      });
      onSubmitted(draft);
      onClose();
    } catch {
      setErrorMessage(
        "Network error while submitting field notes. Check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="work-score-drawer-heading"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] flex items-end justify-end bg-espresso/40 backdrop-blur-[2px] sm:items-stretch"
    >
      <div className="kw-sheet-enter flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-espresso/14 bg-[#faf7f2] shadow-2xl dark:border-white/14 dark:bg-[#14100d] sm:h-full sm:max-h-none sm:max-w-lg sm:rounded-none sm:rounded-l-2xl">
        {/* Sticky Drawer Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-espresso/12 bg-white px-5 pb-4 pt-3 dark:border-white/12 dark:bg-[#191410] sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <div
              aria-hidden="true"
              className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-espresso/20 dark:bg-white/25 sm:hidden"
            />
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-caramel-ink dark:text-amber-400">
                Work Score notes
              </span>
              <span className="rounded-full bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-espresso/75 dark:bg-[#251d17] dark:text-[#d8cdc0]">
                {filledCount} / {WORK_SCORE_TOTAL_FIELDS} ready
              </span>
            </div>
            <h2
              id="work-score-drawer-heading"
              className="mt-1 truncate font-display text-lg font-bold text-espresso dark:text-[#f5efe6]"
            >
              {cafe.name}
            </h2>
            <p className="mt-0.5 truncate text-xs text-espresso/65 dark:text-[#b8a998]">
              {fullAddress}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close field notes drawer"
            className="grid size-10 shrink-0 place-items-center rounded-full text-espresso/60 transition hover:bg-espresso/[0.06] hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          id="work-score-drawer-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
            {alreadyPendingConflict && (
              <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950 dark:border-emerald-800/50 dark:bg-emerald-950/35 dark:text-emerald-200">
                <p>
                  You already submitted field notes for this spot. They&apos;re
                  queued for moderator approval.
                </p>
                <Link
                  href="/me"
                  className="shrink-0 font-semibold underline underline-offset-2"
                >
                  My Account
                </Link>
              </div>
            )}

            {/* Group 1: Core Work & Stay Specs */}
            <div className="space-y-3">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-espresso/60 dark:text-[#b8a998]">
                Core Work &amp; stay specs (4)
              </p>

              {/* 1. Wi-Fi */}
              <div
                id="contrib-field-wifi"
                className={`rounded-xl border border-espresso/12 p-4 transition dark:border-white/12 ${sectionRing("wifi")}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-espresso dark:text-[#f5efe6]">
                    <Wifi className="size-3.5 text-caramel dark:text-amber-400" />
                    Wi-Fi
                  </label>
                  {osmWifiLabel && (
                    <span className="text-[11px] text-espresso/60 dark:text-[#b8a998]">
                      OSM: {osmWifiLabel}
                    </span>
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {WIFI_CHOICES.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateDraft({ wifiStatus: opt.value })}
                      className={pillButtonClass(draft.wifiStatus === opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {draft.wifiStatus === "available" && (
                  <div className="mt-2.5">
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      step="1"
                      inputMode="numeric"
                      value={draft.wifiMbps}
                      onChange={(e) => updateDraft({ wifiMbps: e.target.value })}
                      placeholder="Optional speed test (Mbps), e.g. 50"
                      aria-label="Wi-Fi speed in Mbps"
                      className={inputClass}
                    />
                  </div>
                )}
              </div>

              {/* 2. Outlets */}
              <div
                id="contrib-field-outlets"
                className={`rounded-xl border border-espresso/12 p-4 transition dark:border-white/12 ${sectionRing("outlets")}`}
              >
                <label className="flex items-center gap-1.5 text-xs font-bold text-espresso dark:text-[#f5efe6]">
                  <Plug className="size-3.5 text-caramel dark:text-amber-400" />
                  Outlets
                </label>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {OUTLET_CHOICES.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateDraft({ outletCoverage: opt.value })}
                      className={pillButtonClass(draft.outletCoverage === opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Room noise */}
              <div
                id="contrib-field-noise"
                className={`rounded-xl border border-espresso/12 p-4 transition dark:border-white/12 ${sectionRing("noise")}`}
              >
                <label className="flex items-center gap-1.5 text-xs font-bold text-espresso dark:text-[#f5efe6]">
                  <Volume2 className="size-3.5 text-caramel dark:text-amber-400" />
                  Room noise
                </label>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {NOISE_CHOICES.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateDraft({ noiseLevel: opt.value })}
                      className={pillButtonClass(draft.noiseLevel === opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. 3-hr stay & budget */}
              <div
                id="contrib-field-budget"
                className={`rounded-xl border border-espresso/12 p-4 transition dark:border-white/12 ${sectionRing("budget")}`}
              >
                <p className="flex items-center gap-1.5 text-xs font-bold text-espresso dark:text-[#f5efe6]">
                  <Banknote className="size-3.5 text-caramel dark:text-amber-400" />
                  3-hr stay &amp; budget
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="drawer-min-spend"
                      className="mb-1 block text-[11px] font-medium text-espresso/65 dark:text-[#b8a998]"
                    >
                      Minimum spend (₱)
                    </label>
                    <input
                      id="drawer-min-spend"
                      type="number"
                      min={0}
                      max={50000}
                      inputMode="numeric"
                      value={draft.minSpend}
                      onChange={(e) => updateDraft({ minSpend: e.target.value })}
                      placeholder="e.g. 150 (or 0)"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="drawer-time-limit"
                      className="mb-1 block text-[11px] font-medium text-espresso/65 dark:text-[#b8a998]"
                    >
                      Stay limit (mins)
                    </label>
                    <input
                      id="drawer-time-limit"
                      type="number"
                      min={0}
                      max={1440}
                      inputMode="numeric"
                      value={draft.timeLimitMins}
                      onChange={(e) =>
                        updateDraft({ timeLimitMins: e.target.value })
                      }
                      placeholder="e.g. 180 or 0"
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {TIME_LIMIT_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => updateDraft({ timeLimitMins: preset.value })}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                        draft.timeLimitMins === preset.value
                          ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                          : "border-espresso/14 bg-stone-50 text-espresso/75 hover:border-espresso/30 dark:border-white/12 dark:bg-[#251d17] dark:text-[#b8a998]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Group 2: Additional Work Score Notes */}
            <div className="space-y-3">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-espresso/60 dark:text-[#b8a998]">
                Work-rated details (4)
              </p>

              {/* 5. Drink prices */}
              <div
                id="contrib-field-drinks"
                className={`rounded-xl border border-espresso/12 p-4 transition dark:border-white/12 ${sectionRing("drinks")}`}
              >
                <label
                  htmlFor="drawer-cheapest-drink"
                  className="flex items-center gap-1.5 text-xs font-bold text-espresso dark:text-[#f5efe6]"
                >
                  <Coffee className="size-3.5 text-caramel dark:text-amber-400" />
                  Drink prices (cheapest drink in ₱)
                </label>
                <input
                  id="drawer-cheapest-drink"
                  type="number"
                  min={0}
                  max={50000}
                  inputMode="numeric"
                  value={draft.cheapestDrink}
                  onChange={(e) => updateDraft({ cheapestDrink: e.target.value })}
                  placeholder="e.g. 120"
                  className={`mt-2.5 ${inputClass}`}
                />
              </div>

              {/* 6. Laptop policy */}
              <div
                id="contrib-field-laptop"
                className={`rounded-xl border border-espresso/12 p-4 transition dark:border-white/12 ${sectionRing("laptop")}`}
              >
                <label className="flex items-center gap-1.5 text-xs font-bold text-espresso dark:text-[#f5efe6]">
                  <Laptop className="size-3.5 text-caramel dark:text-amber-400" />
                  Laptop policy
                </label>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {LAPTOP_CHOICES.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateDraft({ laptopPolicy: opt.value })}
                      className={pillButtonClass(draft.laptopPolicy === opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 7. Seat count */}
              <div
                id="contrib-field-seats"
                className={`rounded-xl border border-espresso/12 p-4 transition dark:border-white/12 ${sectionRing("seats")}`}
              >
                <label
                  htmlFor="drawer-seats"
                  className="flex items-center gap-1.5 text-xs font-bold text-espresso dark:text-[#f5efe6]"
                >
                  <Users className="size-3.5 text-caramel dark:text-amber-400" />
                  Seat count (approx.)
                </label>
                <input
                  id="drawer-seats"
                  type="number"
                  min={1}
                  max={2000}
                  step={1}
                  inputMode="numeric"
                  value={draft.seats}
                  onChange={(e) => updateDraft({ seats: e.target.value })}
                  placeholder="e.g. 28"
                  className={`mt-2.5 ${inputClass}`}
                />
              </div>

              {/* 8. Commute tip */}
              <div
                id="contrib-field-commute"
                className={`rounded-xl border border-espresso/12 p-4 transition dark:border-white/12 ${sectionRing("commute")}`}
              >
                <label
                  htmlFor="drawer-commute-note"
                  className="flex items-center gap-1.5 text-xs font-bold text-espresso dark:text-[#f5efe6]"
                >
                  <MapPin className="size-3.5 text-caramel dark:text-amber-400" />
                  Commute tip
                </label>
                <textarea
                  id="drawer-commute-note"
                  rows={2}
                  maxLength={600}
                  value={draft.commuteNote}
                  onChange={(e) => updateDraft({ commuteNote: e.target.value })}
                  placeholder="Nearest station, landmark, jeepney/tricycle drop-off, or parking tip"
                  className="mt-2.5 w-full rounded-lg border border-espresso/18 bg-white px-3 py-2 text-sm text-espresso outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:ring-3 focus:ring-caramel/15 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70 dark:focus:border-amber-400 dark:focus:ring-amber-400/20"
                />
              </div>
            </div>

            {needsLocationConfirm && (
              <div className="space-y-2.5 rounded-xl border border-espresso/12 bg-white p-4 dark:border-white/12 dark:bg-[#1c1612]">
                <p className="text-xs font-bold text-espresso dark:text-[#f5efe6]">
                  Confirm street &amp; city (required for listing review)
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={addressInput}
                    onChange={(e) => setAddressInput(e.target.value)}
                    placeholder="Street or landmark"
                    aria-label="Street address or landmark"
                    className={inputClass}
                  />
                  <input
                    type="text"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    placeholder="City / municipality"
                    aria-label="City or municipality"
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            <div className="rounded-xl border border-espresso/12 bg-white p-4 dark:border-white/12 dark:bg-[#1c1612]">
              <label
                htmlFor="drawer-notes"
                className="block text-xs font-bold text-espresso dark:text-[#f5efe6]"
              >
                Optional reviewer note or vibe check
              </label>
              <textarea
                id="drawer-notes"
                rows={2}
                maxLength={1200}
                value={draft.notes}
                onChange={(e) => updateDraft({ notes: e.target.value })}
                placeholder="Any extra context on vibe, power strips, or seating..."
                className="mt-2 w-full rounded-lg border border-espresso/18 bg-white px-3 py-2 text-sm text-espresso outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:ring-3 focus:ring-caramel/15 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70 dark:focus:border-amber-400 dark:focus:ring-amber-400/20"
              />
              <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-espresso/60 dark:text-[#b8a998]">
                  Need to add photos or opening hours?
                </span>
                <Link
                  href={suggestHref}
                  className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-caramel-ink hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                >
                  Open full form
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          {/* Sticky Drawer Footer */}
          <div className="shrink-0 border-t border-espresso/12 bg-white px-5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-3.5 dark:border-white/12 dark:bg-[#191410] sm:px-6 sm:pb-5">
            {errorMessage && (
              <p
                role="alert"
                className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-200"
              >
                {errorMessage}
              </p>
            )}

            {!auth.loading && !auth.user ? (
              <div className="space-y-2.5">
                <p className="text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                  Sign in with Google to submit field notes. Your typed entries
                  stay saved while you sign in.
                </p>
                <GoogleSignInButton
                  nextPath={sharePath}
                  label="Sign in with Google to submit"
                  variant="primary"
                  className="w-full"
                  onError={(msg) => setErrorMessage(msg)}
                />
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-espresso/15 bg-white px-4 text-xs font-semibold text-espresso/80 transition hover:border-espresso/30 hover:text-espresso dark:border-white/15 dark:bg-[#251d17] dark:text-[#d8cdc0] dark:hover:border-white/30"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || alreadyPendingConflict}
                  className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 disabled:opacity-55 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Submitting…
                    </>
                  ) : alreadyPendingConflict ? (
                    <>
                      <Check className="size-4" />
                      Submitted for review
                    </>
                  ) : (
                    <>
                      <Send className="size-3.5" />
                      {filledCount > 0
                        ? `Submit ${filledCount} ${filledCount === 1 ? "field note" : "field notes"}`
                        : "Submit field notes"}
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
