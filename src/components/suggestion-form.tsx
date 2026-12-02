"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useAuthSession } from "@/lib/auth-client";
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
  "h-11 w-full rounded-lg border border-espresso/15 bg-white px-3 text-sm text-espresso outline-none transition placeholder:text-espresso/55 focus:border-caramel/60 focus:ring-4 focus:ring-caramel/10";
const labelClass = "mb-1.5 block text-xs font-semibold text-espresso/70";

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
    } catch {
      setError("Network error. Please try again.");
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center sm:p-10">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-700">
          Submitted
        </p>
        <h2 className="mt-2 font-display text-3xl font-semibold">
          Salamat!
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-emerald-950">
          {mode === "demo"
            ? "Demo mode: Supabase isn't connected yet, so this submission wasn't stored. Once it is connected, suggestions go to the review queue."
            : isEdit
              ? "Your correction is in the review queue. We check edits against the cafe before updating the listing."
              : "Your suggestion is in the review queue. We check new cafes before publishing them, so expect a short wait."}
        </p>
        {mode === "demo" && (
          <p className="mx-auto mt-4 max-w-md rounded-lg bg-white/70 px-3 py-2 text-[11px] leading-5 text-emerald-950">
            Add your Supabase keys to <code className="font-mono">.env.local</code>{" "}
            to persist suggestions.
          </p>
        )}
        {isEdit && editCafe ? (
          <Link
            href={`/cafes/${editCafe.slug}`}
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg border border-emerald-300 bg-white px-4 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
          >
            <ArrowLeft className="size-4" />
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
            className="mt-6 inline-flex h-10 items-center rounded-lg border border-emerald-300 bg-white px-4 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
          >
            Suggest another cafe
          </button>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-espresso/10 bg-white p-5 shadow-sm sm:p-7"
    >
      {isEdit && editCafe && (
        <div className="mb-4 rounded-xl border border-caramel/25 bg-[#fdf6ec] p-4">
          <p className="text-sm font-semibold">
            Suggesting an edit for {editCafe.name}
          </p>
          <p className="mt-1 text-xs leading-5 text-espresso/65">
            Current details are prefilled. Change what&apos;s wrong and add a
            note about what changed.
          </p>
          <Link
            href={`/cafes/${editCafe.slug}`}
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-caramel-ink underline decoration-caramel/30 underline-offset-2"
          >
            <ArrowLeft className="size-3" />
            Back to the cafe
          </Link>
        </div>
      )}

      <div className="rounded-xl bg-[#f4efe6] p-4">
        <p className="text-sm font-semibold">Helpful details, not perfect data</p>
        <p className="mt-1 text-xs leading-5 text-espresso/65">
          A Facebook link, a photo of the menu, or a quick note about outlets
          is enough. We verify before publishing.
        </p>
      </div>

      <fieldset className="mt-6">
        <legend className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
          Cafe basics
        </legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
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
              City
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
              Facebook or Instagram link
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

      <fieldset className="mt-6 border-t border-espresso/10 pt-6">
        <legend className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
          Work essentials
        </legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="wifiMbps" className={labelClass}>
              Wifi speed, if you know it (Mbps)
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
            <label htmlFor="outletCoverage" className={labelClass}>
              Outlets
            </label>
            <select
              id="outletCoverage"
              value={form.outletCoverage}
              onChange={(event) =>
                update("outletCoverage", event.target.value)
              }
              className={inputClass}
            >
              <option value="unsure">Not sure</option>
              <option value="none">None</option>
              <option value="some">Some seats</option>
              <option value="most">Most seats</option>
            </select>
          </div>
          <div>
            <label htmlFor="noiseLevel" className={labelClass}>
              Noise level
            </label>
            <select
              id="noiseLevel"
              value={form.noiseLevel}
              onChange={(event) => update("noiseLevel", event.target.value)}
              className={inputClass}
            >
              <option value="unsure">Not sure</option>
              <option value="quiet">Quiet</option>
              <option value="moderate">Buzzing</option>
              <option value="lively">Lively</option>
            </select>
          </div>
          <div>
            <label htmlFor="evidenceUrl" className={labelClass}>
              Evidence link (photo, menu, post)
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
        </div>
      </fieldset>

      <fieldset className="mt-6 border-t border-espresso/10 pt-6">
        <legend className="text-[10px] font-bold uppercase tracking-[0.18em] text-caramel">
          Anything else
        </legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="notes" className={labelClass}>
              Notes for the reviewer
            </label>
            <textarea
              id="notes"
              value={form.notes}
              onChange={(event) => update("notes", event.target.value)}
              rows={4}
              placeholder={
                isEdit
                  ? "What changed? e.g. new closing time, outlets were removed, faster wifi."
                  : "What makes this cafe good for studying or working? Any time limits, minimum spend, or quirks?"
              }
              className="w-full rounded-lg border border-espresso/15 bg-white px-3 py-2.5 text-sm text-espresso outline-none transition placeholder:text-espresso/55 focus:border-caramel/60 focus:ring-4 focus:ring-caramel/10"
            />
          </div>
          <div>
            <label htmlFor="submitterName" className={labelClass}>
              Your name (optional)
            </label>
            <input
              id="submitterName"
              value={form.submitterName}
              onChange={(event) => update("submitterName", event.target.value)}
              placeholder="For contributor credit"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="submitterEmail" className={labelClass}>
              Email (optional)
            </label>
            <input
              id="submitterEmail"
              type="email"
              value={form.submitterEmail}
              onChange={(event) => update("submitterEmail", event.target.value)}
              placeholder="If we need to ask a follow-up"
              className={inputClass}
            />
          </div>
        </div>
      </fieldset>

      {error && (
        <p className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-col gap-3 border-t border-espresso/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] text-espresso/65">
          {auth.user ? (
            <span>
              Submitting as <strong>{auth.user.name}</strong> · track status on{" "}
              <Link href="/me" className="underline underline-offset-2">
                My account
              </Link>
              .
            </span>
          ) : (
            <span>
              Google sign-in required.{" "}
              <Link
                href={`/auth/signin?next=${encodeURIComponent(signInNextPath)}`}
                className="font-semibold text-caramel-ink underline underline-offset-2"
              >
                Sign in with Google
              </Link>
              .
            </span>
          )}
        </p>
        <button
          type="submit"
          disabled={status === "submitting"}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90 disabled:cursor-wait disabled:opacity-70"
        >
          {status === "submitting" && (
            <Loader2 className="size-4 animate-spin" />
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
