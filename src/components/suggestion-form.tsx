"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coffee,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  PencilLine,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useAuthSession } from "@/lib/auth-client";
import {
  ALLOWED_PHOTO_MIME_TYPES,
  MAX_PHOTO_BYTES,
  MAX_UPLOAD_PHOTOS,
  type UploadedPhotoDraft,
} from "@/lib/cafe-photos";
import { showToast } from "@/lib/toast";
import type { Cafe } from "@/lib/types";
import {
  extractCoordsFromInput,
  isWithinPhilippines,
  laptopPolicyOptions,
  noiseOptions,
  normalizeHttpUrlInput,
  outletOptions,
  suggestionSchema,
  weekdayOptions,
  wifiStatusOptions,
} from "@/lib/validation";

interface FormState {
  cafeName: string;
  address: string;
  city: string;
  facebookUrl: string;
  wifiStatus: (typeof wifiStatusOptions)[number];
  wifiMbps: string;
  outletCoverage: (typeof outletOptions)[number];
  noiseLevel: (typeof noiseOptions)[number];
  opensAt: string;
  closesAt: string;
  is24h: boolean;
  closedDays: Array<(typeof weekdayOptions)[number]>;
  cheapestDrink: string;
  minSpend: string;
  laptopPolicy: (typeof laptopPolicyOptions)[number];
  timeLimitMins: string;
  aircon: "unsure" | "yes" | "no";
  seats: string;
  commuteNote: string;
  notes: string;
  evidenceUrl: string;
  submitterName: string;
  submitterEmail: string;
}

type Status = "idle" | "submitting" | "success" | "error";

interface InitialDefaults {
  cafeName: string;
  address: string;
  city: string;
  facebookUrl: string;
}

const DRAFT_STORAGE_KEY = "kapewhere:suggest-draft:v1";
const DRAFT_EVENT = "kapewhere:suggest-draft-change";

function readDraftSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function subscribeDraft(callback: () => void) {
  window.addEventListener(DRAFT_EVENT, callback);
  return () => window.removeEventListener(DRAFT_EVENT, callback);
}

function clearDraftStorage() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    window.dispatchEvent(new Event(DRAFT_EVENT));
  } catch {
    // Ignore.
  }
}

const WIFI_OPTIONS = [
  { value: "unsure", label: "Not sure" },
  { value: "available", label: "Has Wi-Fi" },
  { value: "none", label: "No Wi-Fi" },
] as const;

const OUTLET_OPTIONS = [
  { value: "unsure", label: "Not sure" },
  { value: "none", label: "None" },
  { value: "some", label: "Some seats" },
  { value: "most", label: "Most seats" },
] as const;

const NOISE_OPTIONS = [
  { value: "unsure", label: "Not sure" },
  { value: "quiet", label: "Quiet" },
  { value: "moderate", label: "Moderate" },
  { value: "lively", label: "Lively" },
] as const;

const LAPTOP_OPTIONS = [
  { value: "unsure", label: "Not sure" },
  { value: "welcome", label: "Welcome" },
  { value: "limited", label: "Limited" },
  { value: "discouraged", label: "Discouraged" },
] as const;

const AIRCON_OPTIONS = [
  { value: "unsure", label: "Not sure" },
  { value: "yes", label: "Aircon" },
  { value: "no", label: "Open-air / No" },
] as const;

function parseOptionalNumber(raw: string): { valid: boolean; value: number | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: null };
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return { valid: false, value: null };
  return { valid: true, value: parsed };
}

function initialForm(
  defaults: InitialDefaults,
  editCafe?: Cafe | null,
): FormState {
  const wifiStatus: FormState["wifiStatus"] = editCafe
    ? editCafe.wifiMbps === null || editCafe.wifiMbps === 0
      ? editCafe.wifiMbps === 0
        ? "none"
        : "unsure"
      : "available"
    : "unsure";

  return {
    cafeName: editCafe?.name ?? defaults.cafeName,
    address: editCafe?.address ?? defaults.address,
    city: editCafe?.city ?? defaults.city,
    facebookUrl: defaults.facebookUrl,
    wifiStatus,
    wifiMbps:
      editCafe?.wifiMbps != null && editCafe.wifiMbps > 0
        ? String(editCafe.wifiMbps)
        : "",
    outletCoverage: editCafe?.outletCoverage ?? "unsure",
    noiseLevel: editCafe?.noiseLevel ?? "unsure",
    opensAt: editCafe?.is24h ? "" : (editCafe?.opensAt ?? ""),
    closesAt: editCafe?.is24h ? "" : (editCafe?.closesAt ?? ""),
    is24h: Boolean(editCafe?.is24h),
    closedDays: editCafe?.closedDays
      ? editCafe.closedDays.filter((d): d is (typeof weekdayOptions)[number] =>
        (weekdayOptions as readonly string[]).includes(d),
      )
      : [],
    cheapestDrink:
      editCafe?.cheapestDrink != null ? String(editCafe.cheapestDrink) : "",
    minSpend: editCafe?.minSpend != null ? String(editCafe.minSpend) : "",
    laptopPolicy: editCafe?.laptopPolicy ?? "unsure",
    timeLimitMins:
      editCafe?.timeLimitMins != null ? String(editCafe.timeLimitMins) : "",
    aircon: editCafe ? (editCafe.aircon ? "yes" : "no") : "unsure",
    seats: editCafe?.seats != null ? String(editCafe.seats) : "",
    commuteNote: editCafe?.commuteNote ?? "",
    notes: "",
    evidenceUrl: "",
    submitterName: "",
    submitterEmail: "",
  };
}

const inputBaseClass =
  "h-10 w-full rounded-lg border bg-white px-3 text-sm text-espresso outline-none transition placeholder:text-espresso/45 focus:ring-3 dark:bg-[#251d17] dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70";
const inputNormalClass = `${inputBaseClass} border-espresso/18 focus:border-caramel focus:ring-caramel/15 dark:border-white/16 dark:focus:border-amber-400 dark:focus:ring-amber-400/20`;
const inputErrorClass = `${inputBaseClass} border-red-400 focus:border-red-500 focus:ring-red-500/15 dark:border-red-500/70 dark:focus:border-red-400 dark:focus:ring-red-400/20`;
const labelClass =
  "mb-1.5 block text-xs font-semibold text-espresso/75 dark:text-[#b8a998]";

function pillClass(active: boolean) {
  return `h-9 rounded-lg border px-3 text-xs font-semibold transition touch-manipulation ${active
    ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
    : "border-espresso/16 bg-[#faf7f2]/75 text-espresso/75 hover:border-espresso/35 hover:bg-white dark:border-white/14 dark:bg-[#251d17] dark:text-[#b8a998] dark:hover:border-white/30 dark:hover:text-[#f5efe6]"
    }`;
}

export default function SuggestionForm({
  defaultSpotKey = "",
  defaultCafeName = "",
  defaultAddress = "",
  defaultCity = "",
  defaultFacebookUrl = "",
  defaultLat = null,
  defaultLng = null,
  editCafe = null,
  signInNextPath = "/suggest",
}: {
  defaultSpotKey?: string;
  defaultCafeName?: string;
  defaultAddress?: string;
  defaultCity?: string;
  defaultFacebookUrl?: string;
  defaultLat?: number | null;
  defaultLng?: number | null;
  editCafe?: Cafe | null;
  signInNextPath?: string;
}) {
  const auth = useAuthSession();
  const isEdit = editCafe !== null;
  const hasPrefill = Boolean(
    isEdit || defaultSpotKey || defaultCafeName || defaultAddress,
  );

  const [form, setForm] = useState<FormState>(() =>
    initialForm(
      {
        cafeName: defaultCafeName,
        address: defaultAddress,
        city: defaultCity,
        facebookUrl: defaultFacebookUrl,
      },
      editCafe,
    ),
  );
  const [spotKey, setSpotKey] = useState<string>(() =>
    isEdit ? "" : defaultSpotKey,
  );
  const [coords, setCoords] = useState<{ lat: number | null; lng: number | null }>(() => ({
    lat: isEdit ? (editCafe?.lat ?? null) : defaultLat,
    lng: isEdit ? (editCafe?.lng ?? null) : defaultLng,
  }));
  const [mapsPinInput, setMapsPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [locatingPin, setLocatingPin] = useState(false);

  const [photos, setPhotos] = useState<UploadedPhotoDraft[]>([]);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [draftDismissed, setDraftDismissed] = useState(false);

  const savedDraftRaw = useSyncExternalStore(
    subscribeDraft,
    readDraftSnapshot,
    () => null,
  );

  const hasRestoreableDraft =
    !hasPrefill &&
    !draftDismissed &&
    status !== "success" &&
    Boolean(savedDraftRaw) &&
    !form.cafeName &&
    !form.address &&
    !form.city &&
    !form.notes &&
    photos.length === 0 &&
    coords.lat === null;

  useEffect(() => {
    if (hasPrefill || status === "success" || typeof window === "undefined") {
      return;
    }
    try {
      const hasAnyInput = Boolean(
        form.cafeName ||
        form.address ||
        form.city ||
        form.notes ||
        form.wifiMbps ||
        photos.length > 0 ||
        coords.lat !== null,
      );
      if (!hasAnyInput) return;
      window.sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ form, coords, photos }),
      );
      window.dispatchEvent(new Event(DRAFT_EVENT));
    } catch {
      // Ignore storage quota errors.
    }
  }, [coords, form, hasPrefill, photos, status]);

  function handleRestoreDraft() {
    if (!savedDraftRaw) return;
    try {
      const parsed = JSON.parse(savedDraftRaw) as {
        form?: Partial<FormState>;
        coords?: { lat: number | null; lng: number | null };
        photos?: UploadedPhotoDraft[];
      };
      if (parsed.form) {
        setForm((cur) => ({ ...cur, ...parsed.form }));
      }
      if (
        parsed.coords &&
        typeof parsed.coords.lat === "number" &&
        typeof parsed.coords.lng === "number" &&
        isWithinPhilippines(parsed.coords.lat, parsed.coords.lng)
      ) {
        setCoords(parsed.coords);
      }
      if (Array.isArray(parsed.photos)) {
        setPhotos(parsed.photos.slice(0, MAX_UPLOAD_PHOTOS));
      }
      setDraftDismissed(true);
    } catch {
      clearDraftStorage();
    }
  }

  function update<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (error) setError(null);
  }

  function toggleClosedDay(day: (typeof weekdayOptions)[number]) {
    const exists = form.closedDays.includes(day);
    update(
      "closedDays",
      exists
        ? form.closedDays.filter((item) => item !== day)
        : [...form.closedDays, day],
    );
  }

  function handleUrlBlur(field: "facebookUrl" | "evidenceUrl") {
    const normalized = normalizeHttpUrlInput(form[field]);
    if (normalized !== form[field]) {
      update(field, normalized);
    }
  }

  function handleExtractPin(rawInput: string) {
    setMapsPinInput(rawInput);
    setPinError(null);
    if (!rawInput.trim()) return;

    const extracted = extractCoordsFromInput(rawInput);
    if (extracted) {
      setCoords(extracted);
      setMapsPinInput("");
      setFieldErrors((prev) => {
        if (!prev.lat) return prev;
        const next = { ...prev };
        delete next.lat;
        return next;
      });
    } else if (rawInput.trim().length >= 8) {
      setPinError(
        "Could not find Philippine coordinates in that link. Paste a Google Maps URL with @lat,lng or enter coordinates like 14.5547, 121.0244.",
      );
    }
  }

  function handleUseGpsPin() {
    if (!("geolocation" in navigator)) {
      setPinError("Geolocation is unavailable in this browser.");
      return;
    }

    setLocatingPin(true);
    setPinError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocatingPin(false);
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        if (!isWithinPhilippines(lat, lng)) {
          setPinError(
            "Your current GPS coordinates are outside the Philippines.",
          );
          return;
        }
        setCoords({ lat, lng });
      },
      (geoErr) => {
        setLocatingPin(false);
        setPinError(
          geoErr.code === geoErr.PERMISSION_DENIED
            ? "Location permission denied. Paste a Google Maps link instead."
            : "Could not get your GPS pin. Try again or paste a Google Maps link.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  async function handlePhotoFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setPhotoError(null);

    const remaining = MAX_UPLOAD_PHOTOS - photos.length;
    if (remaining <= 0) {
      setPhotoError(`You can attach up to ${MAX_UPLOAD_PHOTOS} photos.`);
      return;
    }

    const selected = Array.from(files).slice(0, remaining);
    for (const file of selected) {
      if (
        !(ALLOWED_PHOTO_MIME_TYPES as readonly string[]).includes(file.type)
      ) {
        setPhotoError("Only JPEG, PNG, and WebP photos are supported.");
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setPhotoError("Each photo must be 5 MB or smaller.");
        continue;
      }

      setUploadingCount((c) => c + 1);
      try {
        const body = new FormData();
        body.append("file", file);
        const res = await fetch("/api/cafe-photos/upload", {
          method: "POST",
          body,
        });
        const rawText = await res.text();
        let json: {
          storagePath?: string;
          publicUrl?: string;
          error?: string;
        } = {};
        try {
          json = JSON.parse(rawText) as typeof json;
        } catch {
          // Non-JSON response (e.g. HTTP 413 or 500 HTML error page).
        }

        if (!res.ok || !json.storagePath || !json.publicUrl) {
          setPhotoError(
            json.error ??
              `Could not upload photo (HTTP ${res.status}). Please try again.`,
          );
        } else {
          setPhotos((cur) => {
            if (cur.length >= MAX_UPLOAD_PHOTOS) return cur;
            return [
              ...cur,
              {
                storagePath: json.storagePath!,
                publicUrl: json.publicUrl!,
                caption: "",
              },
            ];
          });
        }
      } catch (uploadError) {
        console.error("Photo upload request failed", uploadError);
        setPhotoError(
          typeof navigator !== "undefined" && !navigator.onLine
            ? "You appear to be offline. Reconnect and try uploading again."
            : "Upload request was interrupted. Check your connection or file size and try again.",
        );
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
  }

  if (fileInputRef.current) {
    fileInputRef.current.value = "";
  }
}

function updatePhotoCaption(storagePath: string, caption: string) {
  setPhotos((cur) =>
    cur.map((p) => (p.storagePath === storagePath ? { ...p, caption } : p)),
  );
}

function removePhoto(storagePath: string) {
  setPhotos((cur) => cur.filter((p) => p.storagePath !== storagePath));
  setPhotoError(null);
}

function hasEditChanges(): boolean {
  if (!isEdit || !editCafe) return true;
  const wifiNum =
    form.wifiStatus === "none"
      ? 0
      : form.wifiStatus === "available"
        ? parseOptionalNumber(form.wifiMbps).value
        : null;
  const existingWifi = editCafe.wifiMbps ?? null;
  const cheapestNum = parseOptionalNumber(form.cheapestDrink).value;
  const minSpendNum = parseOptionalNumber(form.minSpend).value;
  const limitNum = parseOptionalNumber(form.timeLimitMins).value;
  const seatsNum = parseOptionalNumber(form.seats).value;
  const currentClosed = [...form.closedDays].sort().join(",");
  const existingClosed = [...(editCafe.closedDays ?? [])].sort().join(",");

  return (
    form.cafeName.trim() !== editCafe.name.trim() ||
    form.address.trim() !== editCafe.address.trim() ||
    form.city.trim() !== editCafe.city.trim() ||
    Boolean(form.facebookUrl.trim()) ||
    wifiNum !== existingWifi ||
    form.outletCoverage !== editCafe.outletCoverage ||
    form.noiseLevel !== editCafe.noiseLevel ||
    form.is24h !== Boolean(editCafe.is24h) ||
    (!form.is24h && form.opensAt !== (editCafe.opensAt ?? "")) ||
    (!form.is24h && form.closesAt !== (editCafe.closesAt ?? "")) ||
    currentClosed !== existingClosed ||
    cheapestNum !== (editCafe.cheapestDrink ?? null) ||
    minSpendNum !== (editCafe.minSpend ?? null) ||
    form.laptopPolicy !== editCafe.laptopPolicy ||
    limitNum !== (editCafe.timeLimitMins ?? null) ||
    (form.aircon !== "unsure" &&
      (form.aircon === "yes") !== editCafe.aircon) ||
    seatsNum !== (editCafe.seats ?? null) ||
    form.commuteNote.trim() !== (editCafe.commuteNote ?? "").trim() ||
    Boolean(form.notes.trim()) ||
    Boolean(form.evidenceUrl.trim()) ||
    photos.length > 0
  );
}

async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  setError(null);
  setFieldErrors({});

  const numericChecks: Array<[keyof FormState, string]> = [
    ["wifiMbps", "Please enter a valid number for Wi-Fi speed."],
    ["cheapestDrink", "Please enter a valid drink price."],
    ["minSpend", "Please enter a valid minimum spend."],
    ["timeLimitMins", "Please enter a valid time limit in minutes."],
    ["seats", "Please enter a valid seat count."],
  ];

  const preErrors: Record<string, string> = {};
  for (const [key, msg] of numericChecks) {
    if (key === "wifiMbps" && form.wifiStatus !== "available") continue;
    const check = parseOptionalNumber(String(form[key]));
    if (!check.valid) preErrors[key] = msg;
  }

  if (Object.keys(preErrors).length > 0) {
    setFieldErrors(preErrors);
    setError(Object.values(preErrors)[0]);
    setStatus("error");
    return;
  }

  if (isEdit && !hasEditChanges()) {
    setError(
      "No changes detected yet. Update at least one detail or add a reviewer note.",
    );
    setStatus("error");
    return;
  }

  const payload = {
    type: isEdit ? ("edit" as const) : ("new_cafe" as const),
    cafeSlug: editCafe?.slug ?? "",
    spotKey: isEdit ? "" : spotKey,
    cafeName: form.cafeName,
    address: form.address,
    city: form.city,
    lat: coords.lat,
    lng: coords.lng,
    facebookUrl: normalizeHttpUrlInput(form.facebookUrl),
    wifiStatus: form.wifiStatus,
    wifiMbps:
      form.wifiStatus === "none"
        ? 0
        : form.wifiStatus === "available"
          ? parseOptionalNumber(form.wifiMbps).value
          : null,
    outletCoverage: form.outletCoverage,
    noiseLevel: form.noiseLevel,
    opensAt: form.is24h ? "" : form.opensAt,
    closesAt: form.is24h ? "" : form.closesAt,
    is24h: form.is24h,
    closedDays: form.closedDays,
    cheapestDrink: parseOptionalNumber(form.cheapestDrink).value,
    minSpend: parseOptionalNumber(form.minSpend).value,
    laptopPolicy: form.laptopPolicy,
    timeLimitMins: parseOptionalNumber(form.timeLimitMins).value,
    aircon:
      form.aircon === "unsure" ? null : form.aircon === "yes",
    seats: parseOptionalNumber(form.seats).value,
    commuteNote: form.commuteNote,
    notes: form.notes,
    evidenceUrl: normalizeHttpUrlInput(form.evidenceUrl),
    photos: photos.map((p) => ({
      storagePath: p.storagePath,
      caption: p.caption ?? "",
    })),
    submitterName: form.submitterName,
    submitterEmail: form.submitterEmail,
  };

  const clientCheck = suggestionSchema.safeParse(payload);
  if (!clientCheck.success) {
    const flattened = clientCheck.error.flatten().fieldErrors;
    const mapped: Record<string, string> = {};
    for (const [k, msgs] of Object.entries(flattened)) {
      if (msgs && msgs.length > 0) mapped[k] = msgs[0];
    }
    setFieldErrors(mapped);
    const firstKey = Object.keys(mapped)[0];
    setError(
      (firstKey ? mapped[firstKey] : undefined) ??
      "Please check the highlighted fields.",
    );
    setStatus("error");
    if (firstKey && typeof document !== "undefined") {
      const el = document.getElementById(firstKey);
      el?.focus();
    }
    return;
  }

  setStatus("submitting");

  try {
    const response = await fetch("/api/suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(clientCheck.data),
    });

    const json = (await response.json()) as {
      ok?: boolean;
      error?: string;
      issues?: Record<string, string[]>;
    };

    if (!response.ok) {
      if (json.issues) {
        const mapped: Record<string, string> = {};
        for (const [k, msgs] of Object.entries(json.issues)) {
          if (msgs && msgs.length > 0) mapped[k] = msgs[0];
        }
        setFieldErrors(mapped);
      }
      const firstIssue = json.issues
        ? Object.values(json.issues).flat()[0]
        : undefined;
      setError(
        firstIssue ?? json.error ?? "Something went wrong. Please try again.",
      );
      setStatus("error");
      return;
    }

    clearDraftStorage();

    setStatus("success");
    showToast({
      id: "suggestion-submit",
      tone: "success",
      title: isEdit ? "Edit submitted" : "Café suggestion sent",
      description: "Thanks — queued for moderator review",
    });
  } catch {
    setError("Network error. Please check your connection and try again.");
    setStatus("error");
  }
}

if (status === "success") {
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-7 dark:border-emerald-800/50 dark:bg-emerald-950/35 sm:p-9">
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 size-7 shrink-0 text-emerald-700 dark:text-emerald-400" />
        <div>
          <h2 className="font-display text-2xl font-bold text-emerald-950 dark:text-emerald-100 sm:text-3xl">
            Salamat! Suggestion received
          </h2>
          <p className="mt-2 max-w-[52ch] text-sm leading-6 text-emerald-950/85 dark:text-emerald-200/85">
            {isEdit
              ? "Your correction is in the review queue. Moderators verify edits against the cafe before updating the listing."
              : "Your suggestion is in the review queue. Moderators verify new spots before publishing them to the directory."}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {isEdit && editCafe ? (
              <Link
                href={`/cafes/${editCafe.slug}`}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
              >
                <ArrowLeft className="size-3.5" />
                Back to {editCafe.name}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setForm(
                    initialForm({
                      cafeName: "",
                      address: "",
                      city: "",
                      facebookUrl: "",
                    }),
                  );
                  setSpotKey("");
                  setCoords({ lat: null, lng: null });
                  setPhotos([]);
                  setPhotoError(null);
                  setMapsPinInput("");
                  setPinError(null);
                  setFieldErrors({});
                  setDraftDismissed(false);
                  setStatus("idle");
                  setError(null);
                  clearDraftStorage();
                  if (typeof window !== "undefined" && window.location.search) {
                    window.history.replaceState(null, "", "/suggest");
                  }
                }}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
              >
                <Coffee className="size-3.5 text-amber-300 dark:text-[#14100d]" />
                Suggest another cafe
              </button>
            )}
            <Link
              href="/me"
              className="inline-flex h-10 items-center rounded-lg border border-emerald-300 bg-white px-4 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100/70 dark:border-emerald-700/60 dark:bg-[#1c1612] dark:text-emerald-200 dark:hover:bg-emerald-950/60"
            >
              View status on My Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

return (
  <form
    onSubmit={handleSubmit}
    noValidate
    className="rounded-xl border border-espresso/15 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612] sm:p-7"
  >
    {hasRestoreableDraft && (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-caramel/25 bg-[#fdf6ec] px-3.5 py-2.5 text-xs dark:border-amber-400/30 dark:bg-amber-950/35">
        <span className="font-medium text-espresso dark:text-[#f5efe6]">
          You have an unsaved café draft from earlier.
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRestoreDraft}
            className="rounded-md bg-espresso px-2.5 py-1 text-[11px] font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d]"
          >
            Restore draft
          </button>
          <button
            type="button"
            onClick={() => {
              clearDraftStorage();
              setDraftDismissed(true);
            }}
            className="rounded-md px-2 py-1 text-[11px] font-medium text-espresso/65 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
          >
            Discard
          </button>
        </div>
      </div>
    )}

    {isEdit && editCafe && (
      <div className="mb-5 flex items-start gap-3 rounded-lg border border-caramel/25 bg-[#fdf6ec] p-4 dark:border-amber-400/30 dark:bg-amber-950/35">
        <PencilLine className="mt-0.5 size-4 shrink-0 text-caramel dark:text-amber-400" />
        <div>
          <p className="text-sm font-semibold text-espresso dark:text-[#f5efe6]">
            Suggesting an edit for {editCafe.name}
          </p>
          <p className="mt-0.5 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
            Current details are prefilled below. Update what changed and add a
            short note for the reviewer.
          </p>
          <Link
            href={`/cafes/${editCafe.slug}`}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-caramel-ink underline decoration-caramel/30 underline-offset-2 dark:text-amber-400"
          >
            <ArrowLeft className="size-3" />
            Back to cafe page
          </Link>
        </div>
      </div>
    )}

    {/* Section 1: Location & Identity */}
    <fieldset>
      <legend className="font-display text-lg font-bold text-espresso dark:text-[#f5efe6]">
        Cafe details
      </legend>
      <div className="mt-3.5 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="cafeName" className={labelClass}>
            Cafe name <span className="text-caramel dark:text-amber-400">*</span>
          </label>
          <input
            id="cafeName"
            value={form.cafeName}
            onChange={(event) => update("cafeName", event.target.value)}
            maxLength={120}
            aria-invalid={Boolean(fieldErrors.cafeName)}
            placeholder="e.g. Kape Kalye"
            className={fieldErrors.cafeName ? inputErrorClass : inputNormalClass}
          />
          {fieldErrors.cafeName && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.cafeName}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="address" className={labelClass}>
            Street or landmark{" "}
            <span className="text-caramel dark:text-amber-400">*</span>
          </label>
          <input
            id="address"
            value={form.address}
            onChange={(event) => update("address", event.target.value)}
            maxLength={300}
            aria-invalid={Boolean(fieldErrors.address)}
            placeholder="e.g. 123 Maginhawa St., near Sikatuna"
            className={fieldErrors.address ? inputErrorClass : inputNormalClass}
          />
          {fieldErrors.address && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.address}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="city" className={labelClass}>
            City or municipality{" "}
            {!isEdit && (
              <span className="text-caramel dark:text-amber-400">*</span>
            )}
          </label>
          <input
            id="city"
            value={form.city}
            onChange={(event) => update("city", event.target.value)}
            maxLength={80}
            aria-invalid={Boolean(fieldErrors.city)}
            placeholder="e.g. Dasmariñas or Quezon City"
            className={fieldErrors.city ? inputErrorClass : inputNormalClass}
          />
          {fieldErrors.city && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.city}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="facebookUrl" className={labelClass}>
            Facebook or Instagram page
          </label>
          <input
            id="facebookUrl"
            type="url"
            value={form.facebookUrl}
            onChange={(event) => update("facebookUrl", event.target.value)}
            onBlur={() => handleUrlBlur("facebookUrl")}
            maxLength={2048}
            aria-invalid={Boolean(fieldErrors.facebookUrl)}
            placeholder="https://facebook.com/…"
            className={
              fieldErrors.facebookUrl ? inputErrorClass : inputNormalClass
            }
          />
          {fieldErrors.facebookUrl && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.facebookUrl}
            </p>
          )}
        </div>

        {/* Map Pin / Coordinates Helper */}
        <div className="sm:col-span-2 rounded-xl border border-espresso/12 bg-[#faf7f2]/85 p-3.5 dark:border-white/12 dark:bg-[#251d17]/75">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso dark:text-[#f5efe6]">
              <MapPin className="size-3.5 text-caramel dark:text-amber-400" />
              Map pin location
            </span>
            {coords.lat !== null && coords.lng !== null ? (
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                  {coords.lat.toFixed(4)}°N, {coords.lng.toFixed(4)}°E
                </span>
                {!isEdit && (
                  <button
                    type="button"
                    onClick={() => setCoords({ lat: null, lng: null })}
                    aria-label="Clear pinned coordinates"
                    className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium text-espresso/60 hover:bg-white hover:text-espresso dark:text-[#b8a998] dark:hover:bg-[#1c1612]"
                  >
                    <X className="size-3" />
                    Clear
                  </button>
                )}
              </div>
            ) : (
              <span className="text-[11px] text-espresso/55 dark:text-[#b8a998]">
                Optional, speeds up publishing
              </span>
            )}
          </div>

          {!isEdit && coords.lat === null && (
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={mapsPinInput}
                onChange={(event) => handleExtractPin(event.target.value)}
                placeholder="Paste Google Maps link or lat, lng (e.g. 14.5547, 121.0244)"
                aria-label="Paste Google Maps link or coordinates"
                className={`${inputNormalClass} h-9 flex-1 text-xs`}
              />
              <button
                type="button"
                onClick={handleUseGpsPin}
                disabled={locatingPin}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-espresso/16 bg-white px-3 text-xs font-semibold text-espresso transition hover:border-espresso/30 disabled:opacity-60 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30 touch-manipulation"
              >
                {locatingPin ? (
                  <Loader2 className="size-3.5 animate-spin text-caramel dark:text-amber-400" />
                ) : (
                  <LocateFixed className="size-3.5 text-caramel dark:text-amber-400" />
                )}
                {locatingPin ? "Locating…" : "Use current GPS"}
              </button>
            </div>
          )}

          {(pinError || fieldErrors.lat) && (
            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
              {pinError ?? fieldErrors.lat}
            </p>
          )}
        </div>
      </div>
    </fieldset>

    {/* Section 2: Opening Hours */}
    <fieldset className="mt-7 border-t border-espresso/12 pt-6 dark:border-white/12">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <legend className="inline-flex items-center gap-1.5 font-display text-lg font-bold text-espresso dark:text-[#f5efe6]">
          <Clock className="size-4 text-caramel dark:text-amber-400" />
          Opening hours
        </legend>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-espresso/80 dark:text-[#f5efe6]/85">
          <input
            type="checkbox"
            checked={form.is24h}
            onChange={(event) => update("is24h", event.target.checked)}
            className="size-4 rounded border-espresso/30 accent-espresso dark:accent-amber-400"
          />
          Open 24 hours
        </label>
      </div>

      {!form.is24h && (
        <div className="mt-3.5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="opensAt" className={labelClass}>
              Opens at (Manila time)
            </label>
            <input
              id="opensAt"
              type="time"
              value={form.opensAt}
              onChange={(event) => update("opensAt", event.target.value)}
              aria-invalid={Boolean(fieldErrors.opensAt)}
              className={
                fieldErrors.opensAt ? inputErrorClass : inputNormalClass
              }
            />
            {fieldErrors.opensAt && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {fieldErrors.opensAt}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="closesAt" className={labelClass}>
              Closes at (Manila time)
            </label>
            <input
              id="closesAt"
              type="time"
              value={form.closesAt}
              onChange={(event) => update("closesAt", event.target.value)}
              aria-invalid={Boolean(fieldErrors.closesAt)}
              className={
                fieldErrors.closesAt ? inputErrorClass : inputNormalClass
              }
            />
            {fieldErrors.closesAt && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {fieldErrors.closesAt}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="mt-3.5">
        <span className={labelClass}>Closed days (if any)</span>
        <div className="flex flex-wrap gap-1.5">
          {weekdayOptions.map((day) => {
            const active = form.closedDays.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={active}
                onClick={() => toggleClosedDay(day)}
                className={pillClass(active)}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>
    </fieldset>

    {/* Section 3: Study & Remote-Work Specs */}
    <fieldset className="mt-7 border-t border-espresso/12 pt-6 dark:border-white/12">
      <legend className="font-display text-lg font-bold text-espresso dark:text-[#f5efe6]">
        Work and study specs
      </legend>
      <div className="mt-3.5 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <span className={labelClass}>Wi-Fi availability</span>
          <div
            role="group"
            aria-label="Wi-Fi availability"
            className="grid grid-cols-3 gap-2"
          >
            {WIFI_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={form.wifiStatus === option.value}
                onClick={() => {
                  update("wifiStatus", option.value);
                  if (option.value !== "available") {
                    update("wifiMbps", "");
                  }
                }}
                className={pillClass(form.wifiStatus === option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {form.wifiStatus === "available" && (
          <div>
            <label htmlFor="wifiMbps" className={labelClass}>
              Measured Wi-Fi speed (Mbps, optional)
            </label>
            <input
              id="wifiMbps"
              type="number"
              min={1}
              max={10000}
              inputMode="numeric"
              value={form.wifiMbps}
              onChange={(event) => update("wifiMbps", event.target.value)}
              aria-invalid={Boolean(fieldErrors.wifiMbps)}
              placeholder="e.g. 45"
              className={
                fieldErrors.wifiMbps ? inputErrorClass : inputNormalClass
              }
            />
            {fieldErrors.wifiMbps && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {fieldErrors.wifiMbps}
              </p>
            )}
          </div>
        )}

        <div className={form.wifiStatus === "available" ? "" : "sm:col-span-2"}>
          <label htmlFor="evidenceUrl" className={labelClass}>
            Proof link (photo, menu, or social post)
          </label>
          <input
            id="evidenceUrl"
            type="url"
            value={form.evidenceUrl}
            onChange={(event) => update("evidenceUrl", event.target.value)}
            onBlur={() => handleUrlBlur("evidenceUrl")}
            maxLength={2048}
            aria-invalid={Boolean(fieldErrors.evidenceUrl)}
            placeholder="https://…"
            className={
              fieldErrors.evidenceUrl ? inputErrorClass : inputNormalClass
            }
          />
          {fieldErrors.evidenceUrl && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.evidenceUrl}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <span className={labelClass}>Power outlets</span>
          <div
            role="group"
            aria-label="Power outlets"
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {OUTLET_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={form.outletCoverage === option.value}
                onClick={() => update("outletCoverage", option.value)}
                className={pillClass(form.outletCoverage === option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sm:col-span-2">
          <span className={labelClass}>Noise level</span>
          <div
            role="group"
            aria-label="Noise level"
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {NOISE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={form.noiseLevel === option.value}
                onClick={() => update("noiseLevel", option.value)}
                className={pillClass(form.noiseLevel === option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </fieldset>

    {/* Section 4: Stay, Budget, Seating & Commute (Collapsible unless editing) */}
    <details
      open={isEdit}
      className="group mt-7 rounded-xl border border-espresso/12 bg-[#faf7f2]/70 p-4 dark:border-white/12 dark:bg-[#251d17]/55"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-espresso dark:text-[#f5efe6]">
        <span>Budget, seating, laptop policy &amp; commute tips (optional)</span>
        <ChevronDown className="size-4 text-espresso/55 transition group-open:rotate-180 dark:text-[#b8a998]" />
      </summary>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="cheapestDrink" className={labelClass}>
            Cheapest coffee/drink (₱)
          </label>
          <input
            id="cheapestDrink"
            type="number"
            min={0}
            max={50000}
            inputMode="numeric"
            value={form.cheapestDrink}
            onChange={(event) => update("cheapestDrink", event.target.value)}
            aria-invalid={Boolean(fieldErrors.cheapestDrink)}
            placeholder="e.g. 130"
            className={
              fieldErrors.cheapestDrink ? inputErrorClass : inputNormalClass
            }
          />
          {fieldErrors.cheapestDrink && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.cheapestDrink}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="minSpend" className={labelClass}>
            Minimum spend rule (₱, if any)
          </label>
          <input
            id="minSpend"
            type="number"
            min={0}
            max={50000}
            inputMode="numeric"
            value={form.minSpend}
            onChange={(event) => update("minSpend", event.target.value)}
            aria-invalid={Boolean(fieldErrors.minSpend)}
            placeholder="e.g. 250"
            className={
              fieldErrors.minSpend ? inputErrorClass : inputNormalClass
            }
          />
          {fieldErrors.minSpend && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.minSpend}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="seats" className={labelClass}>
            Approx. seat count
          </label>
          <input
            id="seats"
            type="number"
            min={1}
            max={2000}
            inputMode="numeric"
            value={form.seats}
            onChange={(event) => update("seats", event.target.value)}
            aria-invalid={Boolean(fieldErrors.seats)}
            placeholder="e.g. 24"
            className={fieldErrors.seats ? inputErrorClass : inputNormalClass}
          />
          {fieldErrors.seats && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.seats}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="timeLimitMins" className={labelClass}>
            Stay time limit (minutes, if any)
          </label>
          <input
            id="timeLimitMins"
            type="number"
            min={0}
            max={1440}
            inputMode="numeric"
            value={form.timeLimitMins}
            onChange={(event) => update("timeLimitMins", event.target.value)}
            aria-invalid={Boolean(fieldErrors.timeLimitMins)}
            placeholder="e.g. 180 (leave blank if no limit)"
            className={
              fieldErrors.timeLimitMins ? inputErrorClass : inputNormalClass
            }
          />
          {fieldErrors.timeLimitMins && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.timeLimitMins}
            </p>
          )}
        </div>

        <div>
          <span className={labelClass}>Laptop policy</span>
          <div className="grid grid-cols-2 gap-1.5">
            {LAPTOP_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={form.laptopPolicy === option.value}
                onClick={() => update("laptopPolicy", option.value)}
                className={pillClass(form.laptopPolicy === option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className={labelClass}>Aircon / seating</span>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-1">
            {AIRCON_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={form.aircon === option.value}
                onClick={() => update("aircon", option.value)}
                className={pillClass(form.aircon === option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sm:col-span-2">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="commuteNote" className="text-xs font-semibold text-espresso/75 dark:text-[#b8a998]">
              Commute &amp; arrival tip
            </label>
            <span className="font-mono text-[10px] text-espresso/50 dark:text-[#b8a998]/70">
              {form.commuteNote.length}/600
            </span>
          </div>
          <textarea
            id="commuteNote"
            value={form.commuteNote}
            onChange={(event) => update("commuteNote", event.target.value)}
            maxLength={600}
            rows={2}
            placeholder="e.g. 2nd floor above 7-Eleven; 4 min walk from LRT-2 Katipunan."
            className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-espresso outline-none transition placeholder:text-espresso/45 focus:ring-3 dark:bg-[#251d17] dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70 ${fieldErrors.commuteNote
              ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
              : "border-espresso/18 focus:border-caramel focus:ring-caramel/15 dark:border-white/16 dark:focus:border-amber-400 dark:focus:ring-amber-400/20"
              }`}
          />
          {fieldErrors.commuteNote && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.commuteNote}
            </p>
          )}
        </div>
      </div>
    </details>

    {/* Section 5: Cafe Photos, Notes & Optional Credit Override */}
    <fieldset className="mt-7 border-t border-espresso/12 pt-6 dark:border-white/12">
      <legend className="font-display text-lg font-bold text-espresso dark:text-[#f5efe6]">
        Photos &amp; notes for moderators
      </legend>
      <div className="mt-3.5 space-y-4">
        {/* Direct Photo Upload */}
        <div className="rounded-xl border border-espresso/12 bg-[#faf7f2]/85 p-3.5 dark:border-white/12 dark:bg-[#251d17]/75">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso dark:text-[#f5efe6]">
                <Camera className="size-3.5 text-caramel dark:text-amber-400" />
                Cafe photos (optional, up to {MAX_UPLOAD_PHOTOS})
              </p>
              <p className="mt-0.5 text-[11px] text-espresso/60 dark:text-[#b8a998]">
                Storefront, seating, sockets, or menu board · JPEG, PNG, WebP up to 5 MB.
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(event) => void handlePhotoFiles(event.target.files)}
              className="sr-only"
              id="cafe-photo-upload"
            />
            <button
              type="button"
              disabled={photos.length >= MAX_UPLOAD_PHOTOS || uploadingCount > 0}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-3 text-xs font-semibold text-espresso transition hover:border-espresso/35 disabled:cursor-not-allowed disabled:opacity-55 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30 touch-manipulation"
            >
              {uploadingCount > 0 ? (
                <Loader2 className="size-3.5 animate-spin text-caramel dark:text-amber-400" />
              ) : (
                <Camera className="size-3.5 text-caramel dark:text-amber-400" />
              )}
              {uploadingCount > 0
                ? `Uploading (${uploadingCount})…`
                : photos.length >= MAX_UPLOAD_PHOTOS
                  ? "Max 3 photos"
                  : "Add photos"}
            </button>
          </div>

          {photoError && (
            <p className="mt-2 text-xs text-red-600 dark:text-red-400">
              {photoError}
            </p>
          )}

          {photos.length > 0 && (
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {photos.map((photo, index) => (
                <div
                  key={photo.storagePath}
                  className="overflow-hidden rounded-lg border border-espresso/14 bg-white dark:border-white/14 dark:bg-[#1c1612]"
                >
                  <div className="relative aspect-[4/3] bg-stone-100 dark:bg-[#14100d]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.publicUrl}
                      alt={photo.caption || `Uploaded cafe photo ${index + 1}`}
                      className="size-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(photo.storagePath)}
                      aria-label={`Remove photo ${index + 1}`}
                      className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-espresso/80 text-cream transition hover:bg-espresso"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={photo.caption ?? ""}
                    onChange={(event) =>
                      updatePhotoCaption(photo.storagePath, event.target.value)
                    }
                    maxLength={180}
                    placeholder="Caption (e.g. Second floor sockets)"
                    aria-label={`Caption for photo ${index + 1}`}
                    className="h-8 w-full border-t border-espresso/10 bg-transparent px-2.5 text-[11px] text-espresso outline-none placeholder:text-espresso/45 dark:border-white/10 dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="notes" className="text-xs font-semibold text-espresso/75 dark:text-[#b8a998]">
              Reviewer notes
            </label>
            <span className="font-mono text-[10px] text-espresso/50 dark:text-[#b8a998]/70">
              {form.notes.length}/1200
            </span>
          </div>
          <textarea
            id="notes"
            value={form.notes}
            onChange={(event) => update("notes", event.target.value)}
            maxLength={1200}
            rows={3}
            aria-invalid={Boolean(fieldErrors.notes)}
            placeholder={
              isEdit
                ? "What changed? e.g. new closing time, outlets removed, faster Wi-Fi."
                : "Anything else reviewers should check (e.g. menu highlights, student discount, vibe)."
            }
            className={`w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-espresso outline-none transition placeholder:text-espresso/45 focus:ring-3 dark:bg-[#251d17] dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70 ${fieldErrors.notes
              ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
              : "border-espresso/18 focus:border-caramel focus:ring-caramel/15 dark:border-white/16 dark:focus:border-amber-400 dark:focus:ring-amber-400/20"
              }`}
          />
          {fieldErrors.notes && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.notes}
            </p>
          )}
        </div>

        <details className="text-xs text-espresso/70 dark:text-[#b8a998]">
          <summary className="cursor-pointer font-semibold text-espresso/80 hover:text-espresso dark:text-[#f5efe6]/85">
            Customize display credit name or follow-up email (optional)
          </summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="submitterName" className={labelClass}>
                Display name for credit
              </label>
              <input
                id="submitterName"
                value={form.submitterName}
                onChange={(event) => update("submitterName", event.target.value)}
                maxLength={80}
                placeholder={auth.user?.name || "Your name"}
                className={inputNormalClass}
              />
            </div>
            <div>
              <label htmlFor="submitterEmail" className={labelClass}>
                Follow-up email
              </label>
              <input
                id="submitterEmail"
                type="email"
                value={form.submitterEmail}
                onChange={(event) => update("submitterEmail", event.target.value)}
                maxLength={254}
                aria-invalid={Boolean(fieldErrors.submitterEmail)}
                placeholder={auth.user?.email || "If we need to clarify a detail"}
                className={
                  fieldErrors.submitterEmail ? inputErrorClass : inputNormalClass
                }
              />
              {fieldErrors.submitterEmail && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {fieldErrors.submitterEmail}
                </p>
              )}
            </div>
          </div>
        </details>
      </div>
    </fieldset>

    {error && (
      <p
        role="alert"
        className="mt-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800 dark:border-red-800/50 dark:bg-red-950/40 dark:text-red-200"
      >
        <Info className="mt-0.5 size-4 shrink-0" />
        {error}
      </p>
    )}

    <div className="mt-6 flex flex-col gap-3 border-t border-espresso/12 pt-5 dark:border-white/12 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-espresso/65 dark:text-[#b8a998]">
        {auth.user ? (
          <span>
            Submitting as <strong>{auth.user.name}</strong> (
            <Link
              href="/me"
              className="font-medium text-caramel-ink underline decoration-caramel/30 underline-offset-2 hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
            >
              track on My Account
            </Link>
            )
          </span>
        ) : (
          <span>
            Google sign-in required.{" "}
            <Link
              href={`/auth/signin?next=${encodeURIComponent(signInNextPath)}`}
              className="font-semibold text-caramel-ink underline underline-offset-2 dark:text-amber-400"
            >
              Sign in with Google
            </Link>
          </span>
        )}
      </p>
      <button
        type="submit"
        disabled={status === "submitting" || uploadingCount > 0}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90 disabled:cursor-wait disabled:opacity-70 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300 sm:w-auto"
      >
        {status === "submitting" ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Send className="size-4" />
        )}
        {status === "submitting"
          ? "Sending…"
          : isEdit
            ? "Submit correction"
            : "Submit suggestion"}
      </button>
    </div>
  </form>
);
}
