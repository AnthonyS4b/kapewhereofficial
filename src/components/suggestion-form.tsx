"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Coffee,
  Info,
  Loader2,
  MapPin,
  PencilLine,
  Send,
} from "lucide-react";
import { useAuthSession } from "@/lib/auth-client";
import { showToast } from "@/lib/toast";
import type { Cafe } from "@/lib/types";

interface FormState {
  cafeName: string;
  address: string;
  city: string;
  facebookUrl: string;
  wifiMbps: string;
  outletCoverage: string;
  noiseLevel: string;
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

const initialForm = (
  defaults: InitialDefaults,
  editCafe?: Cafe | null,
): FormState => ({
  cafeName: editCafe?.name ?? defaults.cafeName,
  address: editCafe?.address ?? defaults.address,
  city: editCafe?.city ?? defaults.city,
  facebookUrl: defaults.facebookUrl,
  wifiMbps: editCafe?.wifiMbps != null ? String(editCafe.wifiMbps) : "",
  outletCoverage: editCafe?.outletCoverage ?? "unsure",
  noiseLevel: editCafe?.noiseLevel ?? "unsure",
  notes: "",
  evidenceUrl: "",
  submitterName: "",
  submitterEmail: "",
});

const inputClass =
  "h-10 w-full rounded-lg border border-espresso/18 bg-white px-3 text-sm text-espresso outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:ring-3 focus:ring-caramel/15 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70 dark:focus:border-amber-400 dark:focus:ring-amber-400/20";
const labelClass = "mb-1.5 block text-xs font-semibold text-espresso/75 dark:text-[#b8a998]";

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
  const [status, setStatus] = useState<Status>("idle");
  const [mode, setMode] = useState<"demo" | "stored" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasPinnedCoords =
    !isEdit && defaultLat !== null && defaultLng !== null;

  function update(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");
    setError(null);

    const parsedWifi = form.wifiMbps.trim() ? Number(form.wifiMbps) : null;
    const payload = {
      ...form,
      type: isEdit ? "edit" : "new_cafe",
      cafeSlug: editCafe?.slug ?? "",
      spotKey: isEdit ? "" : spotKey,
      lat: coords.lat,
      lng: coords.lng,
      wifiMbps:
        parsedWifi !== null && Number.isFinite(parsedWifi) ? parsedWifi : null,
    };

    try {
      const response = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await response.json()) as {
        ok?: boolean;
        mode?: "demo" | "stored";
        error?: string;
        issues?: Record<string, string[]>;
      };

      if (!response.ok) {
        const firstIssue = json.issues
          ? Object.values(json.issues).flat()[0]
          : undefined;
        setError(
          firstIssue ?? json.error ?? "Something went wrong. Please try again.",
        );
        setStatus("error");
        return;
      }

      setMode(json.mode ?? "demo");
      setStatus("success");
      showToast({
        id: "suggestion-submit",
        tone: "success",
        title: isEdit ? "Edit submitted" : "Café suggestion sent",
        description: "Thanks — queued for moderator review",
      });
    } catch {
      setError("Network error. Please try again.");
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-7 sm:p-9">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 size-7 shrink-0 text-emerald-700" />
          <div>
            <h2 className="font-display text-2xl font-bold text-emerald-950 sm:text-3xl">
              Salamat! Suggestion received
            </h2>
            <p className="mt-2 max-w-[52ch] text-sm leading-6 text-emerald-950/85">
              {mode === "demo"
                ? "Demo mode: Supabase is not connected yet, so this submission was not saved. Once connected, suggestions enter the review queue."
                : isEdit
                  ? "Your correction is in the review queue. Moderators verify edits against the cafe before updating the listing."
                  : "Your suggestion is in the review queue. Moderators verify new spots before publishing them to the directory."}
            </p>
            {mode === "demo" && (
              <p className="mt-3 inline-block rounded-lg border border-emerald-200 bg-white/80 px-3 py-1.5 text-xs text-emerald-950">
                Add your Supabase keys to{" "}
                <code className="font-mono">.env.local</code> to persist
                suggestions.
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              {isEdit && editCafe ? (
                <Link
                  href={`/cafes/${editCafe.slug}`}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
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
                    setStatus("idle");
                    setMode(null);
                    setError(null);
                    if (typeof window !== "undefined" && window.location.search) {
                      window.history.replaceState(null, "", "/suggest");
                    }
                  }}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
                >
                  <Coffee className="size-3.5 text-amber-300" />
                  Suggest another cafe
                </button>
              )}
              <Link
                href="/me"
                className="inline-flex h-10 items-center rounded-lg border border-emerald-300 bg-white px-4 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100/70"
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
      className="rounded-xl border border-espresso/15 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612] sm:p-7"
    >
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

      {hasPinnedCoords && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-espresso/12 bg-[#faf7f2] px-3.5 py-2.5 text-xs dark:border-white/12 dark:bg-[#251d17]">
          <span className="inline-flex items-center gap-1.5 font-medium text-espresso/80 dark:text-[#f5efe6]">
            <MapPin className="size-3.5 text-caramel dark:text-amber-400" />
            Map pin coordinates attached from OpenStreetMap
          </span>
          <span className="font-mono text-[11px] text-espresso/60 dark:text-[#b8a998]">
            {defaultLat.toFixed(4)}°N, {defaultLng.toFixed(4)}°E
          </span>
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
              Cafe name <span className="text-caramel">*</span>
            </label>
            <input
              id="cafeName"
              value={form.cafeName}
              onChange={(event) => update("cafeName", event.target.value)}
              required
              minLength={2}
              placeholder="e.g. Kape Kalye"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="address" className={labelClass}>
              Street or landmark <span className="text-caramel">*</span>
            </label>
            <input
              id="address"
              value={form.address}
              onChange={(event) => update("address", event.target.value)}
              required
              minLength={5}
              placeholder="e.g. 123 Maginhawa St., near Sikatuna"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="city" className={labelClass}>
              City or municipality
            </label>
            <input
              id="city"
              value={form.city}
              onChange={(event) => update("city", event.target.value)}
              placeholder="e.g. Dasmariñas or Quezon City"
              className={inputClass}
            />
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
              placeholder="https://facebook.com/…"
              className={inputClass}
            />
          </div>
        </div>
      </fieldset>

      {/* Section 2: Study & Remote-Work Specs */}
      <fieldset className="mt-7 border-t border-espresso/12 pt-6 dark:border-white/12">
        <legend className="font-display text-lg font-bold text-espresso dark:text-[#f5efe6]">
          Work and study specs
        </legend>
        <div className="mt-3.5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="wifiMbps" className={labelClass}>
              Wi-Fi speed (Mbps, optional)
            </label>
            <input
              id="wifiMbps"
              type="number"
              min={0}
              max={10000}
              inputMode="numeric"
              value={form.wifiMbps}
              onChange={(event) => update("wifiMbps", event.target.value)}
              placeholder="e.g. 45"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="evidenceUrl" className={labelClass}>
              Proof link (photo, menu, or post)
            </label>
            <input
              id="evidenceUrl"
              type="url"
              value={form.evidenceUrl}
              onChange={(event) => update("evidenceUrl", event.target.value)}
              placeholder="https://…"
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <span className={labelClass}>Power outlets</span>
            <div
              role="group"
              aria-label="Power outlets"
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {OUTLET_OPTIONS.map((option) => {
                const active = form.outletCoverage === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => update("outletCoverage", option.value)}
                    className={`h-9 rounded-lg border px-3 text-xs font-semibold transition ${
                      active
                        ? "border-espresso bg-espresso text-cream"
                        : "border-espresso/16 bg-[#faf7f2]/70 text-espresso/75 hover:border-espresso/35 hover:bg-white"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <span className={labelClass}>Noise level</span>
            <div
              role="group"
              aria-label="Noise level"
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {NOISE_OPTIONS.map((option) => {
                const active = form.noiseLevel === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => update("noiseLevel", option.value)}
                    className={`h-9 rounded-lg border px-3 text-xs font-semibold transition ${
                      active
                        ? "border-espresso bg-espresso text-cream"
                        : "border-espresso/16 bg-[#faf7f2]/70 text-espresso/75 hover:border-espresso/35 hover:bg-white"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </fieldset>

      {/* Section 3: Notes & Credit */}
      <fieldset className="mt-7 border-t border-espresso/12 pt-6">
        <legend className="font-display text-lg font-bold text-espresso">
          Notes and attribution
        </legend>
        <div className="mt-3.5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="notes" className={labelClass}>
              Reviewer notes
            </label>
            <textarea
              id="notes"
              value={form.notes}
              onChange={(event) => update("notes", event.target.value)}
              rows={4}
              placeholder={
                isEdit
                  ? "What changed? e.g. new closing time, outlets removed, faster Wi-Fi."
                  : "Opening hours, drink prices, time limits, or seating tips for working."
              }
              className="w-full rounded-lg border border-espresso/18 bg-white px-3 py-2.5 text-sm text-espresso outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:ring-3 focus:ring-caramel/15"
            />
          </div>
          <div>
            <label htmlFor="submitterName" className={labelClass}>
              Display name for credit (optional)
            </label>
            <input
              id="submitterName"
              value={form.submitterName}
              onChange={(event) => update("submitterName", event.target.value)}
              placeholder={auth.user?.name || "Your name"}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="submitterEmail" className={labelClass}>
              Follow-up email (optional)
            </label>
            <input
              id="submitterEmail"
              type="email"
              value={form.submitterEmail}
              onChange={(event) => update("submitterEmail", event.target.value)}
              placeholder={auth.user?.email || "If we need to clarify a detail"}
              className={inputClass}
            />
          </div>
        </div>
      </fieldset>

      {error && (
        <p
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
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
          disabled={status === "submitting"}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90 disabled:cursor-wait disabled:opacity-70 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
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
