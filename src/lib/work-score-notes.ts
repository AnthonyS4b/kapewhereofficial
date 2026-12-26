import type { NearbyCafe } from "@/lib/nearby";
import type {
  laptopPolicyOptions,
  noiseOptions,
  outletOptions,
  wifiStatusOptions,
} from "@/lib/validation";

export type WorkScoreFieldKey =
  | "wifi"
  | "outlets"
  | "noise"
  | "budget"
  | "commute"
  | "drinks"
  | "laptop"
  | "seats";

export type WorkScoreFieldGroup = "core" | "extra";

export interface WorkScoreFieldMeta {
  key: WorkScoreFieldKey;
  label: string;
  shortLabel: string;
  group: WorkScoreFieldGroup;
}

export const WORK_SCORE_FIELDS: readonly WorkScoreFieldMeta[] = [
  { key: "wifi", label: "Wi-Fi", shortLabel: "Wi-Fi", group: "core" },
  { key: "outlets", label: "Outlets", shortLabel: "Outlets", group: "core" },
  { key: "noise", label: "Room noise", shortLabel: "Room noise", group: "core" },
  {
    key: "budget",
    label: "3-hr stay & budget",
    shortLabel: "3-hr stay & budget",
    group: "core",
  },
  {
    key: "commute",
    label: "Commute tip",
    shortLabel: "Commute tip",
    group: "extra",
  },
  {
    key: "drinks",
    label: "Drink prices",
    shortLabel: "Drink prices",
    group: "extra",
  },
  {
    key: "laptop",
    label: "Laptop policy",
    shortLabel: "Laptop policy",
    group: "extra",
  },
  {
    key: "seats",
    label: "Seat count",
    shortLabel: "Seat count",
    group: "extra",
  },
] as const;

export const WORK_SCORE_TOTAL_FIELDS = WORK_SCORE_FIELDS.length;

export interface ContributionDraftState {
  wifiStatus: (typeof wifiStatusOptions)[number];
  wifiMbps: string;
  outletCoverage: (typeof outletOptions)[number];
  noiseLevel: (typeof noiseOptions)[number];
  minSpend: string;
  timeLimitMins: string;
  cheapestDrink: string;
  laptopPolicy: (typeof laptopPolicyOptions)[number];
  seats: string;
  commuteNote: string;
  notes: string;
  evidenceUrl: string;
}

export interface FieldNoteStatus {
  key: WorkScoreFieldKey;
  label: string;
  group: WorkScoreFieldGroup;
  known: boolean;
  pending: boolean;
  displayValue: string;
}

export function createEmptyContributionDraft(): ContributionDraftState {
  return {
    wifiStatus: "unsure",
    wifiMbps: "",
    outletCoverage: "unsure",
    noiseLevel: "unsure",
    minSpend: "",
    timeLimitMins: "",
    cheapestDrink: "",
    laptopPolicy: "unsure",
    seats: "",
    commuteNote: "",
    notes: "",
    evidenceUrl: "",
  };
}

export function formatOsmWifiLabel(cafe: NearbyCafe): string | null {
  if (!cafe.wifiTag) return null;
  if (cafe.wifiTag.toLowerCase() === "yes") {
    return cafe.wifiFee
      ? `Available (${cafe.wifiFee})`
      : "Available · speed unverified";
  }
  return cafe.wifiFee ? `${cafe.wifiTag} (${cafe.wifiFee})` : cafe.wifiTag;
}

const OUTLET_DISPLAY: Record<
  Exclude<(typeof outletOptions)[number], "unsure">,
  string
> = {
  none: "None",
  some: "Some seats",
  most: "Most seats",
};

const NOISE_DISPLAY: Record<
  Exclude<(typeof noiseOptions)[number], "unsure">,
  string
> = {
  quiet: "Quiet",
  moderate: "Moderate",
  lively: "Lively",
};

const LAPTOP_DISPLAY: Record<
  Exclude<(typeof laptopPolicyOptions)[number], "unsure">,
  string
> = {
  welcome: "Welcome",
  limited: "Limited",
  discouraged: "Discouraged",
};

export function hasSubmittedDraftField(
  draft: ContributionDraftState | null,
  key: WorkScoreFieldKey,
): boolean {
  if (!draft) return false;
  switch (key) {
    case "wifi":
      return draft.wifiStatus !== "unsure";
    case "outlets":
      return draft.outletCoverage !== "unsure";
    case "noise":
      return draft.noiseLevel !== "unsure";
    case "budget":
      return Boolean(draft.minSpend.trim() || draft.timeLimitMins.trim());
    case "commute":
      return Boolean(draft.commuteNote.trim());
    case "drinks":
      return Boolean(draft.cheapestDrink.trim());
    case "laptop":
      return draft.laptopPolicy !== "unsure";
    case "seats":
      return Boolean(draft.seats.trim());
  }
}

export function countDraftFieldNotes(draft: ContributionDraftState): number {
  return WORK_SCORE_FIELDS.reduce(
    (count, field) => count + (hasSubmittedDraftField(draft, field.key) ? 1 : 0),
    0,
  );
}

/**
 * Merges live OpenStreetMap baseline fields with any field notes submitted by
 * the user in the current session so the Hero Card and Sidebar Tracker share
 * one consistent progress count (0..8).
 */
export function resolveWorkScoreFieldStatuses(
  cafe: NearbyCafe,
  submitted: ContributionDraftState | null,
): {
  fields: FieldNoteStatus[];
  completedCount: number;
  pendingCount: number;
} {
  const osmWifiLabel = formatOsmWifiLabel(cafe);

  const fields: FieldNoteStatus[] = WORK_SCORE_FIELDS.map((meta) => {
    switch (meta.key) {
      case "wifi": {
        if (submitted && submitted.wifiStatus !== "unsure") {
          const mbps = submitted.wifiMbps.trim();
          const value =
            submitted.wifiStatus === "none"
              ? "No Wi-Fi"
              : mbps
                ? `Has Wi-Fi · ${mbps} Mbps`
                : "Has Wi-Fi";
          return {
            key: meta.key,
            label: meta.label,
            group: meta.group,
            known: true,
            pending: true,
            displayValue: value,
          };
        }
        return {
          key: meta.key,
          label: meta.label,
          group: meta.group,
          known: osmWifiLabel !== null,
          pending: false,
          displayValue: osmWifiLabel ?? "Not verified yet",
        };
      }

      case "outlets": {
        if (submitted && submitted.outletCoverage !== "unsure") {
          return {
            key: meta.key,
            label: meta.label,
            group: meta.group,
            known: true,
            pending: true,
            displayValue: OUTLET_DISPLAY[submitted.outletCoverage],
          };
        }
        return {
          key: meta.key,
          label: meta.label,
          group: meta.group,
          known: false,
          pending: false,
          displayValue: "Not verified yet",
        };
      }

      case "noise": {
        if (submitted && submitted.noiseLevel !== "unsure") {
          return {
            key: meta.key,
            label: meta.label,
            group: meta.group,
            known: true,
            pending: true,
            displayValue: NOISE_DISPLAY[submitted.noiseLevel],
          };
        }
        return {
          key: meta.key,
          label: meta.label,
          group: meta.group,
          known: false,
          pending: false,
          displayValue: "Not verified yet",
        };
      }

      case "budget": {
        const minSpend = submitted?.minSpend.trim();
        const limitMins = submitted?.timeLimitMins.trim();
        if (minSpend || limitMins) {
          const parts: string[] = [];
          if (minSpend) {
            parts.push(Number(minSpend) === 0 ? "No min spend" : `₱${minSpend} min`);
          }
          if (limitMins) {
            parts.push(Number(limitMins) === 0 ? "No limit" : `${limitMins}m limit`);
          }
          return {
            key: meta.key,
            label: meta.label,
            group: meta.group,
            known: true,
            pending: true,
            displayValue: parts.join(" · "),
          };
        }
        return {
          key: meta.key,
          label: meta.label,
          group: meta.group,
          known: false,
          pending: false,
          displayValue: "Not verified yet",
        };
      }

      case "commute": {
        const note = submitted?.commuteNote.trim();
        return {
          key: meta.key,
          label: meta.label,
          group: meta.group,
          known: Boolean(note),
          pending: Boolean(note),
          displayValue: note || "Not verified yet",
        };
      }

      case "drinks": {
        const drink = submitted?.cheapestDrink.trim();
        return {
          key: meta.key,
          label: meta.label,
          group: meta.group,
          known: Boolean(drink),
          pending: Boolean(drink),
          displayValue: drink ? `From ₱${drink}` : "Not verified yet",
        };
      }

      case "laptop": {
        if (submitted && submitted.laptopPolicy !== "unsure") {
          return {
            key: meta.key,
            label: meta.label,
            group: meta.group,
            known: true,
            pending: true,
            displayValue: LAPTOP_DISPLAY[submitted.laptopPolicy],
          };
        }
        return {
          key: meta.key,
          label: meta.label,
          group: meta.group,
          known: false,
          pending: false,
          displayValue: "Not verified yet",
        };
      }

      case "seats": {
        const seats = submitted?.seats.trim();
        return {
          key: meta.key,
          label: meta.label,
          group: meta.group,
          known: Boolean(seats),
          pending: Boolean(seats),
          displayValue: seats ? `~${seats} seats` : "Not verified yet",
        };
      }
    }
  });

  const completedCount = fields.filter((f) => f.known).length;
  const pendingCount = fields.filter((f) => f.pending).length;

  return { fields, completedCount, pendingCount };
}
