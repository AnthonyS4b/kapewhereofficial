import type { AreaPreset } from "@/lib/areas";

export const FILTERS_EVENT = "kapewhere:filters";
export const AREA_STATE_EVENT = "kapewhere:area-state";
export const RESET_EXPLORER_EVENT = "kapewhere:reset-detail";
export const REQUEST_LOCATE_EVENT = "kapewhere:request-locate";
export const SELECT_PRESET_EVENT = "kapewhere:select-preset";
export const CLEAR_AREA_EVENT = "kapewhere:clear-area";
export const FOCUS_SAVED_CAFE_EVENT = "kapewhere:focus-saved";
export const OPEN_PROMPT_EVENT = "kapewhere:open-prompt";

export interface AreaIndicator {
  active: boolean;
  isGps: boolean;
  label: string | null;
}

const SERVER_URL_SNAPSHOT = "";
const SERVER_AREA_INDICATOR: AreaIndicator = {
  active: false,
  isGps: false,
  label: null,
};

let currentAreaIndicator: AreaIndicator = SERVER_AREA_INDICATOR;

export function subscribeToUrl(callback: () => void) {
  window.addEventListener("popstate", callback);
  window.addEventListener(FILTERS_EVENT, callback);

  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener(FILTERS_EVENT, callback);
  };
}

export function getUrlSnapshot(): string {
  return window.location.search;
}

export function getServerUrlSnapshot(): string {
  return SERVER_URL_SNAPSHOT;
}

export function writeExplorerUrl(params: URLSearchParams) {
  const search = params.toString();
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`,
  );
  window.dispatchEvent(new Event(FILTERS_EVENT));
}

export function subscribeAreaIndicator(callback: () => void) {
  window.addEventListener(AREA_STATE_EVENT, callback);
  return () => window.removeEventListener(AREA_STATE_EVENT, callback);
}

export function getAreaIndicatorSnapshot(): AreaIndicator {
  return currentAreaIndicator;
}

export function getServerAreaIndicatorSnapshot(): AreaIndicator {
  return SERVER_AREA_INDICATOR;
}

/**
 * Publishes active location/area status so the persistent header reflects explorer state.
 */
export function publishAreaIndicator(next: AreaIndicator) {
  if (
    currentAreaIndicator.active === next.active &&
    currentAreaIndicator.isGps === next.isGps &&
    currentAreaIndicator.label === next.label
  ) {
    return;
  }
  currentAreaIndicator = next;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AREA_STATE_EVENT));
  }
}

export function dispatchSelectPreset(preset: AreaPreset) {
  window.dispatchEvent(
    new CustomEvent<AreaPreset>(SELECT_PRESET_EVENT, { detail: preset }),
  );
}
