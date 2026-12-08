"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImagePlus,
  Loader2,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { AdminCafeItem } from "@/lib/admin-data";
import { CAFE_STATUSES, WEEKDAYS } from "@/lib/admin-validation";

const PAGE_SIZE = 12;

interface CafeFormState {
  name: string;
  slug: string;
  description: string;
  addressLine: string;
  barangay: string;
  city: string;
  province: string;
  lat: string;
  lng: string;
  priceBand: string;
  cheapestDrink: string;
  avgDrink: string;
  opensAt: string;
  closesAt: string;
  is24h: boolean;
  closedDays: string[];
  phone: string;
  facebookUrl: string;
  instagramUrl: string;
  status: AdminCafeItem["status"];
  confirmations: string;
  wifiMbps: string;
  outletCoverage: "none" | "some" | "most";
  noiseLevel: "quiet" | "moderate" | "lively";
  aircon: boolean;
  laptopPolicy: "welcome" | "limited" | "discouraged";
  timeLimitMins: string;
  minSpend: string;
  studentDiscount: boolean;
  gcash: boolean;
  seats: string;
  tags: string;
  commuteNote: string;
}

function emptyCafeForm(): CafeFormState {
  return {
    name: "",
    slug: "",
    description: "",
    addressLine: "",
    barangay: "",
    city: "",
    province: "",
    lat: "14.5547",
    lng: "121.0244",
    priceBand: "2",
    cheapestDrink: "140",
    avgDrink: "180",
    opensAt: "08:00",
    closesAt: "21:00",
    is24h: false,
    closedDays: [],
    phone: "",
    facebookUrl: "",
    instagramUrl: "",
    status: "published",
    confirmations: "1",
    wifiMbps: "",
    outletCoverage: "some",
    noiseLevel: "moderate",
    aircon: true,
    laptopPolicy: "welcome",
    timeLimitMins: "",
    minSpend: "",
    studentDiscount: false,
    gcash: true,
    seats: "24",
    tags: "",
    commuteNote: "",
  };
}

function formFromCafe(cafe: AdminCafeItem): CafeFormState {
  return {
    name: cafe.name,
    slug: cafe.slug,
    description: cafe.description,
    addressLine: cafe.addressLine,
    barangay: cafe.barangay,
    city: cafe.city,
    province: cafe.province,
    lat: String(cafe.lat),
    lng: String(cafe.lng),
    priceBand: String(cafe.priceBand),
    cheapestDrink: cafe.cheapestDrink !== null ? String(cafe.cheapestDrink) : "",
    avgDrink: cafe.avgDrink !== null ? String(cafe.avgDrink) : "",
    opensAt: cafe.opensAt ?? "",
    closesAt: cafe.closesAt ?? "",
    is24h: cafe.is24h,
    closedDays: cafe.closedDays,
    phone: cafe.phone ?? "",
    facebookUrl: cafe.facebookUrl ?? "",
    instagramUrl: cafe.instagramUrl ?? "",
    status: cafe.status,
    confirmations: String(cafe.confirmations),
    wifiMbps: cafe.wifiMbps !== null ? String(cafe.wifiMbps) : "",
    outletCoverage: cafe.outletCoverage,
    noiseLevel: cafe.noiseLevel,
    aircon: cafe.aircon,
    laptopPolicy: cafe.laptopPolicy,
    timeLimitMins: cafe.timeLimitMins !== null ? String(cafe.timeLimitMins) : "",
    minSpend: cafe.minSpend !== null ? String(cafe.minSpend) : "",
    studentDiscount: cafe.studentDiscount,
    gcash: cafe.gcash,
    seats: String(cafe.seats),
    tags: cafe.tags.join(", "),
    commuteNote: cafe.commuteNote,
  };
}

function cafeStatusPill(status: AdminCafeItem["status"]): string {
  switch (status) {
    case "published":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "draft":
      return "border-stone-200 bg-stone-100 text-espresso/75";
    case "temporarily_closed":
      return "border-amber-200 bg-amber-50 text-amber-900";
    case "closed":
    case "archived":
      return "border-rose-200 bg-rose-50 text-rose-800";
  }
}

export default function AdminCafesView({
  initialCafes,
}: {
  initialCafes: AdminCafeItem[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [cafes, setCafes] = useState<AdminCafeItem[]>(initialCafes);
  const [prevInitialCafes, setPrevInitialCafes] =
    useState<AdminCafeItem[]>(initialCafes);
  if (prevInitialCafes !== initialCafes) {
    setPrevInitialCafes(initialCafes);
    setCafes(initialCafes);
  }

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const editParam = searchParams.get("edit");
  const newParam = searchParams.get("new");
  const urlDrawerKey = `${newParam ?? ""}|${editParam ?? ""}`;

  const initialEditCafe = editParam
    ? initialCafes.find((c) => c.id === editParam) ?? null
    : null;

  const [drawerMode, setDrawerMode] = useState<"closed" | "create" | "edit">(
    () =>
      initialEditCafe
        ? "edit"
        : newParam === "1"
          ? "create"
          : "closed",
  );
  const [editingId, setEditingId] = useState<string | null>(
    () => initialEditCafe?.id ?? null,
  );
  const [drawerTab, setDrawerTab] = useState<"details" | "specs" | "photos">(
    "details",
  );
  const [form, setForm] = useState<CafeFormState>(() =>
    initialEditCafe ? formFromCafe(initialEditCafe) : emptyCafeForm(),
  );
  const [prevUrlDrawerKey, setPrevUrlDrawerKey] = useState(urlDrawerKey);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deletingPhotoId, setDeletingPhotoId] = useState<string | null>(null);
  const [photoAlt, setPhotoAlt] = useState("");
  const [photoCredit, setPhotoCredit] = useState("");
  const drawerBodyRef = useRef<HTMLDivElement | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (feedback && drawerBodyRef.current) {
      drawerBodyRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [feedback]);

  if (prevUrlDrawerKey !== urlDrawerKey) {
    setPrevUrlDrawerKey(urlDrawerKey);
    if (editParam) {
      const target = cafes.find((c) => c.id === editParam);
      if (target) {
        setEditingId(target.id);
        setForm(formFromCafe(target));
        setDrawerTab("details");
        setDrawerMode("edit");
        setConfirmDelete(false);
        setFeedback(null);
      }
    } else if (newParam === "1") {
      setEditingId(null);
      setForm(emptyCafeForm());
      setDrawerTab("details");
      setDrawerMode("create");
      setConfirmDelete(false);
      setFeedback(null);
    }
  }

  const editingCafe = useMemo(
    () => (editingId ? cafes.find((c) => c.id === editingId) ?? null : null),
    [cafes, editingId],
  );

  const cities = useMemo(
    () =>
      [...new Set(cafes.map((c) => c.city).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [cafes],
  );

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return cafes.filter((cafe) => {
      if (statusFilter !== "all" && cafe.status !== statusFilter) return false;
      if (cityFilter !== "all" && cafe.city !== cityFilter) return false;
      if (!needle) return true;
      return [
        cafe.name,
        cafe.slug,
        cafe.addressLine,
        cafe.barangay,
        cafe.city,
        ...cafe.tags,
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [cafes, cityFilter, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const closeDrawer = useCallback(() => {
    setDrawerMode("closed");
    setConfirmDelete(false);
    if (editParam || newParam) {
      router.replace("/admin/cafes", { scroll: false });
    }
  }, [editParam, newParam, router]);

  useEffect(() => {
    if (drawerMode === "closed") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeDrawer, drawerMode]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyCafeForm());
    setDrawerTab("details");
    setDrawerMode("create");
    setConfirmDelete(false);
    setFeedback(null);
  }

  function openEdit(cafe: AdminCafeItem) {
    setEditingId(cafe.id);
    setForm(formFromCafe(cafe));
    setDrawerTab("details");
    setDrawerMode("edit");
    setConfirmDelete(false);
    setFeedback(null);
  }

  async function refreshCafes() {
    const res = await fetch("/api/admin/cafes", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { cafes?: AdminCafeItem[] };
      if (Array.isArray(json.cafes)) setCafes(json.cafes);
    }
    router.refresh();
  }

  async function handleGeocode() {
    const q = [form.name, form.addressLine, form.city]
      .filter(Boolean)
      .join(", ")
      .slice(0, 160);
    if (q.trim().length < 2) return;
    setGeocoding(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/geocode?q=${encodeURIComponent(q)}&track=0`,
      );
      const json = (await res.json()) as { lat?: number; lng?: number; error?: string };
      if (!res.ok || typeof json.lat !== "number" || typeof json.lng !== "number") {
        setFeedback({
          tone: "error",
          text: json.error || "Could not resolve coordinates for that address.",
        });
        return;
      }
      setForm((prev) => ({
        ...prev,
        lat: json.lat!.toFixed(6),
        lng: json.lng!.toFixed(6),
      }));
      setFeedback({ tone: "ok", text: "Coordinates updated from OpenStreetMap." });
    } catch {
      setFeedback({ tone: "error", text: "Geocoding request failed." });
    } finally {
      setGeocoding(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setFeedback(null);

    const latStr = form.lat.trim();
    const lngStr = form.lng.trim();
    const lat = Number(latStr);
    const lng = Number(lngStr);
    if (!latStr || !lngStr || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      setFeedback({
        tone: "error",
        text: "Enter valid numeric latitude and longitude coordinates.",
      });
      setSaving(false);
      return;
    }

    const parseOptionalNum = (
      raw: string,
      label: string,
      opts?: { integer?: boolean; min?: number; max?: number },
    ): { ok: true; value: number | null } | { ok: false; error: string } => {
      const trimmed = raw.trim();
      if (!trimmed) return { ok: true, value: null };
      const num = Number(trimmed);
      if (!Number.isFinite(num)) {
        return { ok: false, error: `${label} must be a valid number.` };
      }
      if (opts?.integer && !Number.isInteger(num)) {
        return { ok: false, error: `${label} must be a whole number.` };
      }
      if (opts?.min !== undefined && num < opts.min) {
        return { ok: false, error: `${label} must be at least ${opts.min}.` };
      }
      if (opts?.max !== undefined && num > opts.max) {
        return { ok: false, error: `${label} must be at most ${opts.max}.` };
      }
      return { ok: true, value: num };
    };

    const cheapestDrinkRes = parseOptionalNum(form.cheapestDrink, "Cheapest drink", { min: 0, max: 50000 });
    const avgDrinkRes = parseOptionalNum(form.avgDrink, "Average drink", { min: 0, max: 50000 });
    const wifiRes = parseOptionalNum(form.wifiMbps, "Wi-Fi speed", { min: 0, max: 10000 });
    const timeLimitRes = parseOptionalNum(form.timeLimitMins, "Time limit", { integer: true, min: 0, max: 1440 });
    const minSpendRes = parseOptionalNum(form.minSpend, "Minimum spend", { min: 0, max: 50000 });
    const seatsRes = parseOptionalNum(form.seats, "Seats", { integer: true, min: 0, max: 2000 });
    const confirmationsRes = parseOptionalNum(form.confirmations, "Confirmations", { integer: true, min: 0, max: 100000 });
    const priceBandNum = Number(form.priceBand);

    if (
      !cheapestDrinkRes.ok ||
      !avgDrinkRes.ok ||
      !wifiRes.ok ||
      !timeLimitRes.ok ||
      !minSpendRes.ok ||
      !seatsRes.ok ||
      !confirmationsRes.ok
    ) {
      const firstErr =
        (!cheapestDrinkRes.ok && cheapestDrinkRes.error) ||
        (!avgDrinkRes.ok && avgDrinkRes.error) ||
        (!wifiRes.ok && wifiRes.error) ||
        (!timeLimitRes.ok && timeLimitRes.error) ||
        (!minSpendRes.ok && minSpendRes.error) ||
        (!seatsRes.ok && seatsRes.error) ||
        (!confirmationsRes.ok && confirmationsRes.error) ||
        "Check numeric fields and try again.";
      setFeedback({ tone: "error", text: firstErr });
      setSaving(false);
      return;
    }

    if (!Number.isInteger(priceBandNum) || priceBandNum < 1 || priceBandNum > 4) {
      setFeedback({ tone: "error", text: "Price band must be between 1 and 4." });
      setSaving(false);
      return;
    }

    const payload = {
      name: form.name,
      slug: form.slug,
      description: form.description || null,
      addressLine: form.addressLine,
      barangay: form.barangay || null,
      city: form.city,
      province: form.province || null,
      lat,
      lng,
      priceBand: priceBandNum,
      cheapestDrink: cheapestDrinkRes.value,
      avgDrink: avgDrinkRes.value,
      opensAt: form.is24h ? null : form.opensAt || null,
      closesAt: form.is24h ? null : form.closesAt || null,
      is24h: form.is24h,
      closedDays: form.closedDays,
      phone: form.phone || null,
      facebookUrl: form.facebookUrl || null,
      instagramUrl: form.instagramUrl || null,
      status: form.status,
      confirmations: confirmationsRes.value ?? 0,
      wifiMbps: wifiRes.value,
      outletCoverage: form.outletCoverage,
      noiseLevel: form.noiseLevel,
      aircon: form.aircon,
      laptopPolicy: form.laptopPolicy,
      timeLimitMins: timeLimitRes.value,
      minSpend: minSpendRes.value,
      studentDiscount: form.studentDiscount,
      gcash: form.gcash,
      seats: seatsRes.value ?? 0,
      tags: form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      commuteNote: form.commuteNote || null,
    };

    try {
      const url =
        drawerMode === "edit" && editingId
          ? `/api/admin/cafes/${editingId}`
          : "/api/admin/cafes";
      const method = drawerMode === "edit" ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        id?: string;
        slug?: string;
        cafe?: { id: string; slug: string };
        error?: string;
        issues?: Record<string, string[]>;
      };

      if (!res.ok) {
        const firstIssue = json.issues
          ? Object.values(json.issues).flat()[0]
          : undefined;
        setFeedback({
          tone: "error",
          text: firstIssue || json.error || "Could not save café.",
        });
        return;
      }

      await refreshCafes();
      if (drawerMode === "create" && json.cafe?.id) {
        setEditingId(json.cafe.id);
        setDrawerMode("edit");
        setForm((prev) => ({ ...prev, slug: json.cafe?.slug ?? prev.slug }));
        setFeedback({
          tone: "ok",
          text: "Café created. You can now upload photos in the Photos tab.",
        });
      } else {
        if (json.slug) {
          setForm((prev) => ({ ...prev, slug: json.slug ?? prev.slug }));
        }
        setFeedback({ tone: "ok", text: "Café changes saved and published cache refreshed." });
      }
    } catch {
      setFeedback({ tone: "error", text: "Network error while saving café." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingId) return;
    setDeleting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/cafes/${editingId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setFeedback({
          tone: "error",
          text: json?.error || "Could not delete café.",
        });
        return;
      }
      await refreshCafes();
      setDrawerMode("closed");
      setEditingId(null);
    } catch {
      setFeedback({ tone: "error", text: "Network error while deleting café." });
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  async function handlePhotoUpload(file: File | undefined) {
    if (!file || !editingId) return;
    setUploadingPhoto(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (photoAlt.trim()) fd.append("alt", photoAlt.trim());
      if (photoCredit.trim()) fd.append("credit", photoCredit.trim());

      const res = await fetch(`/api/admin/cafes/${editingId}/photos`, {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ tone: "error", text: json.error || "Photo upload failed." });
        return;
      }
      setPhotoAlt("");
      setPhotoCredit("");
      await refreshCafes();
      setFeedback({ tone: "ok", text: "Photo uploaded to cafe-photos storage." });
    } catch {
      setFeedback({ tone: "error", text: "Network error during upload." });
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleDeletePhoto(photoId: string, source: "cafe_photos" | "spot_photos") {
    if (!editingId || deletingPhotoId) return;
    setDeletingPhotoId(photoId);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/cafes/${editingId}/photos/${photoId}?source=${encodeURIComponent(source)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        setFeedback({ tone: "error", text: "Could not delete photo." });
        return;
      }
      await refreshCafes();
      setFeedback({ tone: "ok", text: "Photo deleted." });
    } catch {
      setFeedback({ tone: "error", text: "Network error while removing photo." });
    } finally {
      setDeletingPhotoId(null);
    }
  }

  function toggleClosedDay(day: string) {
    setForm((prev) => ({
      ...prev,
      closedDays: prev.closedDays.includes(day)
        ? prev.closedDays.filter((d) => d !== day)
        : [...prev.closedDays, day],
    }));
  }

  return (
    <div className="space-y-5">
      {/* Controls Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-espresso/45" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search café name, slug, city, or tag"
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
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso outline-none focus:border-caramel"
          >
            <option value="all">All statuses ({cafes.length})</option>
            {CAFE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st.replaceAll("_", " ")}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by city"
            value={cityFilter}
            onChange={(e) => {
              setCityFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso outline-none focus:border-caramel"
          >
            <option value="all">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
        >
          <Plus className="size-4 text-amber-300" />
          New café listing
        </button>
      </div>

      {/* Cafes Table */}
      <div className="overflow-hidden rounded-xl border border-espresso/12 bg-white">
        {paged.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-display text-base font-bold text-espresso">
              No cafés found
            </p>
            <p className="mt-1 text-xs text-espresso/60">
              {cafes.length === 0
                ? "Add your first verified café listing or approve one from the Suggestions queue."
                : "Adjust your search or status filter to see more cafés."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-espresso/12 bg-[#f4efe6]/70 text-espresso/65">
                  <th className="px-4 py-3 font-semibold">Café</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Hours</th>
                  <th className="px-3 py-3 font-semibold">Work specs</th>
                  <th className="px-3 py-3 text-right font-semibold">
                    Views / Saves
                  </th>
                  <th className="px-3 py-3 text-right font-semibold">Photos</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-espresso/8">
                {paged.map((cafe) => (
                  <tr key={cafe.id} className="hover:bg-stone-50/80">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-espresso">{cafe.name}</p>
                      <p className="mt-0.5 max-w-xs truncate text-[11px] text-espresso/60">
                        {cafe.barangay ? `${cafe.barangay}, ` : ""}
                        {cafe.city}
                      </p>
                      <p className="font-mono text-[10px] text-espresso/45">
                        {cafe.lat.toFixed(4)}, {cafe.lng.toFixed(4)}
                      </p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${cafeStatusPill(cafe.status)}`}
                      >
                        {cafe.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap font-mono text-[11px] text-espresso/75">
                      {cafe.is24h
                        ? "24 hours"
                        : cafe.opensAt && cafe.closesAt
                          ? `${cafe.opensAt}–${cafe.closesAt}`
                          : "Unset"}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-[11px] text-espresso/75">
                      <span>
                        {cafe.wifiMbps ? `${cafe.wifiMbps} Mbps` : "No Wi-Fi"} ·{" "}
                        {cafe.outletCoverage} outlets
                      </span>
                      {cafe.workScore !== null && (
                        <span className="ml-1.5 rounded bg-stone-100 px-1.5 py-0.5 font-mono font-semibold text-espresso">
                          {cafe.workScore.toFixed(1)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap font-mono text-[11px] tabular-nums text-espresso/80">
                      {cafe.viewsCount} / {cafe.favoritesCount}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap font-mono text-[11px] tabular-nums text-espresso/75">
                      {cafe.photos.length}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {cafe.status === "published" && (
                          <Link
                            href={`/cafes/${cafe.slug}`}
                            target="_blank"
                            aria-label={`View ${cafe.name} live`}
                            className="grid size-8 place-items-center rounded-lg border border-espresso/12 text-espresso/60 hover:border-espresso/30 hover:text-espresso"
                          >
                            <ExternalLink className="size-3.5" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(cafe)}
                          className="inline-flex h-8 items-center rounded-lg border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso transition hover:border-espresso hover:bg-espresso hover:text-cream"
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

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

      {/* Create / Edit Slide-Over Drawer */}
      {drawerMode !== "closed" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={drawerMode === "create" ? "Create cafe listing" : `Edit ${form.name}`}
          className="fixed inset-0 z-50 flex justify-end"
        >
          <div
            aria-hidden="true"
            onClick={closeDrawer}
            className="fixed inset-0 bg-espresso/35 backdrop-blur-[1px]"
          />
          <div className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-espresso/12 px-5 py-4">
              <div>
                <h2 className="font-display text-xl font-bold text-espresso">
                  {drawerMode === "create" ? "Add new café" : form.name || "Edit café"}
                </h2>
                <p className="text-xs text-espresso/60">
                  Changes sync directly to Supabase and revalidate live public pages.
                </p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close editor"
                className="grid size-9 place-items-center rounded-lg text-espresso/55 hover:bg-stone-100 hover:text-espresso"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Editor Sub-tabs */}
            <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap border-b border-espresso/10 bg-[#faf7f2] px-5 pt-2">
              {(
                [
                  { id: "details", label: "Details & hours" },
                  { id: "specs", label: "Work specs & coordinates" },
                  ...(drawerMode === "edit"
                    ? [
                        {
                          id: "photos" as const,
                          label: `Photos (${editingCafe?.photos.length ?? 0})`,
                        },
                      ]
                    : []),
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDrawerTab(tab.id)}
                  className={`border-b-2 px-3 py-2 text-xs font-semibold transition ${
                    drawerTab === tab.id
                      ? "border-espresso text-espresso"
                      : "border-transparent text-espresso/55 hover:text-espresso"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              ref={drawerBodyRef}
              className="flex-1 space-y-4 overflow-y-auto px-5 py-5"
            >
              {feedback && (
                <div
                  role="status"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    feedback.tone === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-rose-200 bg-rose-50 text-rose-900"
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {drawerTab === "details" && (
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="cafe-name" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Café name *
                    </label>
                    <input
                      id="cafe-name"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="cafe-slug" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      URL slug (auto-generated if blank)
                    </label>
                    <input
                      id="cafe-slug"
                      value={form.slug}
                      onChange={(e) =>
                        setForm({ ...form, slug: e.target.value.toLowerCase() })
                      }
                      placeholder="kape-kalye-makati"
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 font-mono text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="cafe-status" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Status
                    </label>
                    <select
                      id="cafe-status"
                      value={form.status}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          status: e.target.value as AdminCafeItem["status"],
                        })
                      }
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-2.5 text-xs text-espresso outline-none focus:border-caramel"
                    >
                      {CAFE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="cafe-address" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Street address *
                    </label>
                    <input
                      id="cafe-address"
                      value={form.addressLine}
                      onChange={(e) =>
                        setForm({ ...form, addressLine: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="cafe-barangay" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Neighborhood / Barangay
                    </label>
                    <input
                      id="cafe-barangay"
                      value={form.barangay}
                      onChange={(e) =>
                        setForm({ ...form, barangay: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="cafe-city" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      City / Municipality *
                    </label>
                    <input
                      id="cafe-city"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="cafe-province" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Province / Region
                    </label>
                    <input
                      id="cafe-province"
                      value={form.province}
                      onChange={(e) =>
                        setForm({ ...form, province: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="cafe-phone" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Phone
                    </label>
                    <input
                      id="cafe-phone"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="cafe-fb" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Facebook URL
                    </label>
                    <input
                      id="cafe-fb"
                      type="url"
                      value={form.facebookUrl}
                      onChange={(e) =>
                        setForm({ ...form, facebookUrl: e.target.value })
                      }
                      placeholder="https://facebook.com/..."
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div>
                    <label htmlFor="cafe-ig" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Instagram URL
                    </label>
                    <input
                      id="cafe-ig"
                      type="url"
                      value={form.instagramUrl}
                      onChange={(e) =>
                        setForm({ ...form, instagramUrl: e.target.value })
                      }
                      placeholder="https://instagram.com/..."
                      className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="cafe-desc" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                      Description
                    </label>
                    <textarea
                      id="cafe-desc"
                      rows={3}
                      value={form.description}
                      onChange={(e) =>
                        setForm({ ...form, description: e.target.value })
                      }
                      className="w-full rounded-lg border border-espresso/18 bg-white px-3 py-2 text-xs text-espresso outline-none focus:border-caramel"
                    />
                  </div>

                  {/* Opening Hours */}
                  <div className="rounded-xl border border-espresso/10 bg-[#faf7f2]/70 p-3.5 sm:col-span-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-espresso">
                        Opening hours
                      </span>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-espresso">
                        <input
                          type="checkbox"
                          checked={form.is24h}
                          onChange={(e) =>
                            setForm({ ...form, is24h: e.target.checked })
                          }
                        />
                        Open 24 hours
                      </label>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="cafe-opens" className="mb-1 block text-[11px] font-medium text-espresso/65">
                          Opens at
                        </label>
                        <input
                          id="cafe-opens"
                          type="time"
                          disabled={form.is24h}
                          value={form.opensAt}
                          onChange={(e) =>
                            setForm({ ...form, opensAt: e.target.value })
                          }
                          className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-2.5 font-mono text-xs text-espresso disabled:opacity-50"
                        />
                      </div>
                      <div>
                        <label htmlFor="cafe-closes" className="mb-1 block text-[11px] font-medium text-espresso/65">
                          Closes at
                        </label>
                        <input
                          id="cafe-closes"
                          type="time"
                          disabled={form.is24h}
                          value={form.closesAt}
                          onChange={(e) =>
                            setForm({ ...form, closesAt: e.target.value })
                          }
                          className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-2.5 font-mono text-xs text-espresso disabled:opacity-50"
                        />
                      </div>
                    </div>
                    <div className="mt-3">
                      <span className="mb-1.5 block text-[11px] font-medium text-espresso/65">
                        Closed days
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {WEEKDAYS.map((day) => {
                          const closed = form.closedDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => toggleClosedDay(day)}
                              className={`h-8 rounded-lg border px-2.5 text-xs font-semibold transition ${
                                closed
                                  ? "border-rose-300 bg-rose-50 text-rose-800"
                                  : "border-espresso/15 bg-white text-espresso/70"
                              }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {drawerTab === "specs" && (
                <div className="space-y-4">
                  {/* Coordinates box */}
                  <div className="rounded-xl border border-espresso/10 bg-[#faf7f2]/70 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-espresso">
                        Map coordinates
                      </span>
                      <div className="flex items-center gap-2">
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
                          Geocode address
                        </button>
                        {form.lat && form.lng && (
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${encodeURIComponent(form.lat)}&mlon=${encodeURIComponent(form.lng)}#map=17/${encodeURIComponent(form.lat)}/${encodeURIComponent(form.lng)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-espresso/15 bg-white px-2.5 text-[11px] font-semibold text-caramel-ink hover:border-caramel"
                          >
                            Check pin
                            <ExternalLink className="size-3" />
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="cafe-lat" className="mb-1 block text-[11px] font-medium text-espresso/65">
                          Latitude *
                        </label>
                        <input
                          id="cafe-lat"
                          value={form.lat}
                          onChange={(e) => setForm({ ...form, lat: e.target.value })}
                          className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 font-mono text-xs text-espresso outline-none focus:border-caramel"
                        />
                      </div>
                      <div>
                        <label htmlFor="cafe-lng" className="mb-1 block text-[11px] font-medium text-espresso/65">
                          Longitude *
                        </label>
                        <input
                          id="cafe-lng"
                          value={form.lng}
                          onChange={(e) => setForm({ ...form, lng: e.target.value })}
                          className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 font-mono text-xs text-espresso outline-none focus:border-caramel"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Specs grid */}
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="cafe-wifi" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                        Wi-Fi speed (Mbps)
                      </label>
                      <input
                        id="cafe-wifi"
                        type="number"
                        value={form.wifiMbps}
                        onChange={(e) =>
                          setForm({ ...form, wifiMbps: e.target.value })
                        }
                        className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                      />
                    </div>
                    <div>
                      <label htmlFor="cafe-outlets" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                        Power outlets
                      </label>
                      <select
                        id="cafe-outlets"
                        value={form.outletCoverage}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            outletCoverage: e.target.value as
                              | "none"
                              | "some"
                              | "most",
                          })
                        }
                        className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-2.5 text-xs text-espresso outline-none focus:border-caramel"
                      >
                        <option value="none">None</option>
                        <option value="some">Some seats</option>
                        <option value="most">Most seats</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cafe-noise" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                        Noise level
                      </label>
                      <select
                        id="cafe-noise"
                        value={form.noiseLevel}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            noiseLevel: e.target.value as
                              | "quiet"
                              | "moderate"
                              | "lively",
                          })
                        }
                        className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-2.5 text-xs text-espresso outline-none focus:border-caramel"
                      >
                        <option value="quiet">Quiet</option>
                        <option value="moderate">Moderate</option>
                        <option value="lively">Lively</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cafe-policy" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                        Laptop policy
                      </label>
                      <select
                        id="cafe-policy"
                        value={form.laptopPolicy}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            laptopPolicy: e.target.value as
                              | "welcome"
                              | "limited"
                              | "discouraged",
                          })
                        }
                        className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-2.5 text-xs text-espresso outline-none focus:border-caramel"
                      >
                        <option value="welcome">Welcome</option>
                        <option value="limited">Limited</option>
                        <option value="discouraged">Discouraged</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cafe-price-band" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                        Price band (1–4)
                      </label>
                      <select
                        id="cafe-price-band"
                        value={form.priceBand}
                        onChange={(e) =>
                          setForm({ ...form, priceBand: e.target.value })
                        }
                        className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-2.5 text-xs text-espresso outline-none focus:border-caramel"
                      >
                        <option value="1">₱ (Budget)</option>
                        <option value="2">₱₱ (Moderate)</option>
                        <option value="3">₱₱₱ (Specialty)</option>
                        <option value="4">₱₱₱₱ (Premium)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cafe-seats" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                        Seats capacity
                      </label>
                      <input
                        id="cafe-seats"
                        type="number"
                        value={form.seats}
                        onChange={(e) => setForm({ ...form, seats: e.target.value })}
                        className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                      />
                    </div>
                    <div>
                      <label htmlFor="cafe-cheapest" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                        Cheapest drink (₱)
                      </label>
                      <input
                        id="cafe-cheapest"
                        type="number"
                        value={form.cheapestDrink}
                        onChange={(e) =>
                          setForm({ ...form, cheapestDrink: e.target.value })
                        }
                        className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                      />
                    </div>
                    <div>
                      <label htmlFor="cafe-avg" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                        Average drink (₱)
                      </label>
                      <input
                        id="cafe-avg"
                        type="number"
                        value={form.avgDrink}
                        onChange={(e) =>
                          setForm({ ...form, avgDrink: e.target.value })
                        }
                        className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                      />
                    </div>
                    <div>
                      <label htmlFor="cafe-timelimit" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                        Time limit (mins, blank = none)
                      </label>
                      <input
                        id="cafe-timelimit"
                        type="number"
                        value={form.timeLimitMins}
                        onChange={(e) =>
                          setForm({ ...form, timeLimitMins: e.target.value })
                        }
                        className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                      />
                    </div>
                    <div>
                      <label htmlFor="cafe-minspend" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                        Min spend (₱, blank = none)
                      </label>
                      <input
                        id="cafe-minspend"
                        type="number"
                        value={form.minSpend}
                        onChange={(e) =>
                          setForm({ ...form, minSpend: e.target.value })
                        }
                        className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-4 pt-1 sm:col-span-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-espresso">
                        <input
                          type="checkbox"
                          checked={form.aircon}
                          onChange={(e) =>
                            setForm({ ...form, aircon: e.target.checked })
                          }
                        />
                        Air-conditioned
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-espresso">
                        <input
                          type="checkbox"
                          checked={form.gcash}
                          onChange={(e) =>
                            setForm({ ...form, gcash: e.target.checked })
                          }
                        />
                        GCash accepted
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-espresso">
                        <input
                          type="checkbox"
                          checked={form.studentDiscount}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              studentDiscount: e.target.checked,
                            })
                          }
                        />
                        Student discount
                      </label>
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="cafe-tags" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                        Tags (comma-separated)
                      </label>
                      <input
                        id="cafe-tags"
                        value={form.tags}
                        onChange={(e) => setForm({ ...form, tags: e.target.value })}
                        placeholder="late night, pour over, group tables"
                        className="h-9 w-full rounded-lg border border-espresso/18 bg-white px-3 text-xs text-espresso outline-none focus:border-caramel"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="cafe-commute" className="mb-1 block text-[11px] font-semibold text-espresso/70">
                        Commute note
                      </label>
                      <textarea
                        id="cafe-commute"
                        rows={2}
                        value={form.commuteNote}
                        onChange={(e) =>
                          setForm({ ...form, commuteNote: e.target.value })
                        }
                        className="w-full rounded-lg border border-espresso/18 bg-white px-3 py-2 text-xs text-espresso outline-none focus:border-caramel"
                      />
                    </div>
                  </div>
                </div>
              )}

              {drawerTab === "photos" && editingCafe && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-dashed border-espresso/20 bg-[#faf7f2]/70 p-4">
                    <p className="text-xs font-bold text-espresso">
                      Upload verified photo
                    </p>
                    <p className="mt-0.5 text-[11px] text-espresso/60">
                      JPEG, PNG, or WebP up to 5 MB. Published immediately to the café gallery.
                    </p>
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                      <input
                        value={photoAlt}
                        onChange={(e) => setPhotoAlt(e.target.value)}
                        placeholder="Caption / alt text (optional)"
                        className="h-9 rounded-lg border border-espresso/18 bg-white px-3 text-xs outline-none focus:border-caramel"
                      />
                      <input
                        value={photoCredit}
                        onChange={(e) => setPhotoCredit(e.target.value)}
                        placeholder="Photo credit (optional)"
                        className="h-9 rounded-lg border border-espresso/18 bg-white px-3 text-xs outline-none focus:border-caramel"
                      />
                    </div>
                    <label className="mt-3 inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90">
                      {uploadingPhoto ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="size-3.5 text-amber-300" />
                      )}
                      {uploadingPhoto ? "Uploading…" : "Choose image file"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploadingPhoto}
                        className="sr-only"
                        onChange={(e) => {
                          void handlePhotoUpload(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>

                  {editingCafe.photos.length === 0 ? (
                    <p className="py-6 text-center text-xs text-espresso/55">
                      No real photos uploaded yet. Public listing falls back to sample preview imagery until a photo is uploaded.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      {editingCafe.photos.map((photo) => (
                        <div
                          key={`${photo.source}-${photo.id}`}
                          className="overflow-hidden rounded-xl border border-espresso/12 bg-white"
                        >
                          <div className="relative aspect-video bg-stone-100">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={photo.url}
                              alt={photo.alt || editingCafe.name}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
                            <span className="truncate text-espresso/75">
                              {photo.alt || "Café photo"}
                            </span>
                            <button
                              type="button"
                              disabled={deletingPhotoId !== null}
                              onClick={() =>
                                void handleDeletePhoto(photo.id, photo.source)
                              }
                              aria-label="Delete photo"
                              className="grid size-7 shrink-0 place-items-center rounded-md text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                            >
                              {deletingPhotoId === photo.id ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="size-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-espresso/12 bg-stone-50/80 px-5 py-3.5">
              <div>
                {drawerMode === "edit" && editingId && (
                  confirmDelete ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => void handleDelete()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                      >
                        {deleting && <Loader2 className="size-3.5 animate-spin" />}
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="h-9 rounded-lg px-2.5 text-xs font-semibold text-espresso/65 hover:text-espresso"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-800 hover:bg-rose-50"
                    >
                      <Trash2 className="size-3.5" />
                      Delete café
                    </button>
                  )
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="h-9 rounded-lg border border-espresso/15 bg-white px-3.5 text-xs font-semibold text-espresso/75 hover:text-espresso"
                >
                  Close
                </button>
                {drawerTab !== "photos" && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream hover:bg-espresso/90 disabled:opacity-60"
                  >
                    {saving && <Loader2 className="size-3.5 animate-spin" />}
                    {drawerMode === "create" ? "Create café" : "Save changes"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
