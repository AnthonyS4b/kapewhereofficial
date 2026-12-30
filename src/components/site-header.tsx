"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from "react";
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  Download,
  HelpCircle,
  Info,
  ListMinus,
  LogOut,
  Menu,
  MoreHorizontal,
  Newspaper,
  Trash2,
  User,
  X,
} from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import SignInPromptModal from "@/components/sign-in-prompt-modal";
import { ThemeToggle } from "@/components/theme-toggle";
import { signOutUser, useAuthSession } from "@/lib/auth-client";
import {
  FOCUS_SAVED_CAFE_EVENT,
  getAreaIndicatorSnapshot,
  getServerAreaIndicatorSnapshot,
  getServerUrlSnapshot,
  getUrlSnapshot,
  OPEN_PROMPT_EVENT,
  RESET_EXPLORER_EVENT,
  subscribeAreaIndicator,
  subscribeToUrl,
  writeExplorerUrl,
} from "@/lib/explorer-nav";
import {
  buildSuggestUrlFromNearby,
  getOsmOpenStatus,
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
  unavailable: "text-espresso/55 dark:text-[#9c8f80]",
  unknown: "text-amber-700 dark:text-amber-400",
};

type HeaderMenu = "saved" | "account" | "mobile" | null;

export default function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const navRef = useRef<HTMLDivElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const savedOverflowRef = useRef<HTMLDivElement>(null);

  const search = useSyncExternalStore(
    subscribeToUrl,
    getUrlSnapshot,
    getServerUrlSnapshot,
  );
  const openNowActive = useMemo(
    () => new URLSearchParams(search).get("openNow") === "1",
    [search],
  );
  const area = useSyncExternalStore(
    subscribeAreaIndicator,
    getAreaIndicatorSnapshot,
    getServerAreaIndicatorSnapshot,
  );
  const savedCafes = useSavedCafes();
  const auth = useAuthSession();

  const [menuState, setMenuState] = useState<{
    menu: Exclude<HeaderMenu, null>;
    pathname: string;
  } | null>(null);
  const openMenu: HeaderMenu =
    menuState && menuState.pathname === pathname ? menuState.menu : null;

  function setOpenMenu(
    next: HeaderMenu | ((current: HeaderMenu) => HeaderMenu),
  ) {
    setMenuState((prev) => {
      const current = prev && prev.pathname === pathname ? prev.menu : null;
      const resolved = typeof next === "function" ? next(current) : next;
      return resolved ? { menu: resolved, pathname } : null;
    });
  }

  const [authError, setAuthError] = useState<string | null>(null);
  const [savedOverflowOpen, setSavedOverflowOpen] = useState(false);
  const [editingSaved, setEditingSaved] = useState(false);
  const [removedUndo, setRemovedUndo] = useState<{
    label: string;
    entries: ReadonlyArray<{ cafe: SavedCafe; index: number }>;
  } | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  function closeMenus() {
    setMenuState(null);
    setSavedOverflowOpen(false);
    setEditingSaved(false);
    setRemovedUndo(null);
  }

  useEffect(() => {
    if (!removedUndo) return;
    const timer = window.setTimeout(() => setRemovedUndo(null), 8000);
    return () => window.clearTimeout(timer);
  }, [removedUndo]);

  useEffect(() => {
    if (openMenu !== "saved") return;
    const frame = window.requestAnimationFrame(() => setNow(new Date()));
    return () => window.cancelAnimationFrame(frame);
  }, [openMenu]);

  useEffect(() => {
    if (openMenu !== "mobile" && openMenu !== "saved") return;
    const breakpoint = openMenu === "mobile" ? "(min-width: 1024px)" : "(min-width: 640px)";
    const media = window.matchMedia(breakpoint);
    const shouldLock = !media.matches;
    const previousOverflow = document.body.style.overflow;
    if (shouldLock) {
      document.body.style.overflow = "hidden";
    }

    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches && openMenu === "mobile") {
        setMenuState(null);
      }
      document.body.style.overflow = event.matches ? previousOverflow : "hidden";
    };
    media.addEventListener("change", onChange);
    return () => {
      document.body.style.overflow = previousOverflow;
      media.removeEventListener("change", onChange);
    };
  }, [openMenu]);

  useEffect(() => {
    if (!openMenu) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        savedOverflowOpen &&
        target &&
        !savedOverflowRef.current?.contains(target)
      ) {
        setSavedOverflowOpen(false);
      }
      if (
        (target && navRef.current?.contains(target)) ||
        (target && mobileDrawerRef.current?.contains(target)) ||
        (target && backdropRef.current?.contains(target))
      ) {
        return;
      }
      setMenuState(null);
      setSavedOverflowOpen(false);
      setEditingSaved(false);
      setRemovedUndo(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (savedOverflowOpen) {
          setSavedOverflowOpen(false);
          return;
        }
        setMenuState(null);
        setEditingSaved(false);
        setRemovedUndo(null);
      }
    };

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, { capture: true });
    };
  }, [openMenu, savedOverflowOpen]);

  function handleBrandClick(event: MouseEvent<HTMLAnchorElement>) {
    setOpenMenu(null);
    if (pathname !== "/") return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleExploreClick(
    event: MouseEvent<HTMLAnchorElement>,
    clearOpenNow = false,
  ) {
    setOpenMenu(null);
    if (pathname !== "/explore") return;

    event.preventDefault();
    if (clearOpenNow && openNowActive) {
      const next = new URLSearchParams(window.location.search);
      next.delete("openNow");
      writeExplorerUrl(next);
    }
    window.dispatchEvent(new Event(RESET_EXPLORER_EVENT));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleOpenNowToggle() {
    setOpenMenu(null);
    if (pathname !== "/explore") {
      router.push(openNowActive ? "/explore" : "/explore?openNow=1");
      return;
    }

    const next = new URLSearchParams(window.location.search);
    const turningOn = next.get("openNow") !== "1";
    if (turningOn) next.set("openNow", "1");
    else next.delete("openNow");
    writeExplorerUrl(next);
    window.dispatchEvent(new Event(RESET_EXPLORER_EVENT));

    if (turningOn && !area.active) {
      window.dispatchEvent(new Event(OPEN_PROMPT_EVENT));
    }
  }

  function handleOpenSavedCafe(item: SavedCafe) {
    setOpenMenu(null);
    if (item.kind === "curated" && item.slug) {
      router.push(`/cafes/${item.slug}`);
      return;
    }

    if (pathname === "/explore") {
      window.dispatchEvent(
        new CustomEvent<SavedCafe>(FOCUS_SAVED_CAFE_EVENT, { detail: item }),
      );
      return;
    }

    const params = new URLSearchParams({
      focus: item.id,
      lat: String(item.lat),
      lng: String(item.lng),
      label: item.city || item.name,
    });
    router.push(`/explore?${params.toString()}`);
  }

  const isHomeRoute = pathname === "/";
  const isExploreRoute = pathname === "/explore";
  const isCafesRoute =
    pathname === "/cafes" || pathname.startsWith("/cafes/");
  const isBlogRoute =
    pathname === "/blog" || pathname.startsWith("/blog/");
  const isSuggestRoute = pathname === "/suggest";
  const isAboutRoute = pathname === "/about";
  const isFaqRoute = pathname === "/faq";
  const visibleSaved = auth.user ? savedCafes : [];

  const navLinkClass = (active: boolean) =>
    `inline-flex h-9 items-center whitespace-nowrap rounded-lg px-2.5 text-sm transition xl:px-3 ${active
      ? "bg-espresso/[0.08] font-semibold text-espresso dark:bg-white/12 dark:text-[#f5efe6]"
      : "font-medium text-espresso/70 hover:bg-espresso/[0.05] hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/8 dark:hover:text-[#f5efe6]"
    }`;

  const headerIconBtnClass = (active: boolean) =>
    `relative inline-flex size-11 items-center justify-center rounded-full transition active:scale-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel touch-manipulation ${active
      ? "bg-espresso/[0.08] text-espresso dark:bg-white/14 dark:text-[#f5efe6]"
      : "bg-transparent text-espresso/75 hover:bg-espresso/[0.06] hover:text-espresso active:bg-espresso/[0.12] dark:text-[#f5efe6]/80 dark:hover:bg-white/10 dark:hover:text-[#f5efe6] dark:active:bg-white/16"
    }`;

  return (
    <>
      {(openMenu === "mobile" || openMenu === "saved") && (
        <div
          ref={backdropRef}
          aria-hidden="true"
          onClick={(event) => {
            event.stopPropagation();
            closeMenus();
          }}
          className={
            openMenu === "mobile"
              ? "fixed inset-0 z-[55] bg-espresso/30 lg:hidden"
              : "fixed inset-0 z-[55] bg-espresso/30 sm:hidden"
          }
        />
      )}

      <header
        className={`sticky pwa-safe-top ${openMenu ? "z-[60]" : "z-40"}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 border-b border-espresso/15 bg-cream/95 backdrop-blur-md dark:border-white/12 dark:bg-[#14100d]/92"
        />
        <div
          ref={navRef}
          className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-3 sm:px-4"
        >
          {/* Left Zone: Brand */}
          <div className="flex shrink-0 items-center">
            <Link
              href="/"
              onClick={handleBrandClick}
              aria-label="KapeWhere home"
              className="flex shrink-0 items-center"
            >
              <BrandLogo variant="beta" preload className="h-7 w-auto sm:h-9" />
            </Link>
          </div>

          {/* Center Zone (Desktop): Editorial Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-0.5 lg:flex xl:gap-1"
          >
            <Link
              href="/"
              onClick={handleBrandClick}
              aria-current={isHomeRoute ? "page" : undefined}
              className={navLinkClass(isHomeRoute)}
            >
              Home
            </Link>

            <Link
              href="/explore"
              onClick={(event) => handleExploreClick(event, true)}
              aria-current={
                isExploreRoute && !openNowActive ? "page" : undefined
              }
              className={navLinkClass(isExploreRoute && !openNowActive)}
            >
              Explore
            </Link>

            <Link
              href="/cafes"
              onClick={() => setOpenMenu(null)}
              aria-current={isCafesRoute ? "page" : undefined}
              className={navLinkClass(isCafesRoute)}
            >
              All Cafés
            </Link>

            <button
              type="button"
              onClick={handleOpenNowToggle}
              aria-pressed={isExploreRoute && openNowActive}
              className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm transition xl:px-3 ${isExploreRoute && openNowActive
                ? "bg-emerald-50 font-semibold text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "font-medium text-espresso/70 hover:bg-espresso/[0.05] hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/8 dark:hover:text-[#f5efe6]"
                }`}
            >
              {isExploreRoute && openNowActive && (
                <span className="size-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
              )}
              <span>Open now</span>
            </button>

            <Link
              href="/blog"
              onClick={() => setOpenMenu(null)}
              aria-current={isBlogRoute ? "page" : undefined}
              className={navLinkClass(isBlogRoute)}
            >
              Blog
            </Link>

            <Link
              href="/about"
              onClick={() => setOpenMenu(null)}
              aria-current={isAboutRoute ? "page" : undefined}
              className={navLinkClass(isAboutRoute)}
            >
              About
            </Link>
          </nav>

          {/* Right Zone: Utilities, Saved, Desktop CTA, Account, Mobile Drawer Toggle */}
          <div className="-mr-2 flex shrink-0 items-center gap-0.5 sm:gap-1 lg:mr-0 lg:gap-1.5">
            <ThemeToggle />

            {/* Saved Cafes Shortlist (all screens) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setSavedOverflowOpen(false);
                  setEditingSaved(false);
                  setRemovedUndo(null);
                  setOpenMenu((cur) => (cur === "saved" ? null : "saved"));
                }}
                aria-expanded={openMenu === "saved"}
                aria-haspopup="dialog"
                data-saved-cafes-anchor
                title="Saved cafes"
                aria-label={
                  visibleSaved.length > 0
                    ? `Saved cafes (${visibleSaved.length})`
                    : "Saved cafes"
                }
                className={headerIconBtnClass(openMenu === "saved")}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Bookmark
                    className={`size-5 ${visibleSaved.length > 0
                      ? "fill-caramel text-caramel dark:fill-amber-400 dark:text-amber-400"
                      : ""
                      }`}
                  />
                  {visibleSaved.length > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-espresso px-1 font-mono text-[9px] font-bold leading-none text-cream ring-2 ring-cream dark:bg-amber-400 dark:text-[#14100d] dark:ring-[#14100d]"
                    >
                      {visibleSaved.length > 9 ? "9+" : visibleSaved.length}
                    </span>
                  )}
                </span>
              </button>

              {openMenu === "saved" && (
                <div
                  role="dialog"
                  aria-label="Saved cafes shortlist"
                  className="kw-sheet-enter kw-sheet-scroll fixed inset-x-0 bottom-0 z-[60] max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t border-espresso/12 bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-2.5 shadow-[0_-16px_40px_rgba(35,26,18,0.18)] dark:border-white/12 dark:bg-[#191410] dark:text-[#f5efe6] dark:shadow-[0_-16px_40px_rgba(0,0,0,0.55)] sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:mt-2 sm:max-h-[75dvh] sm:w-[360px] sm:rounded-2xl sm:border sm:p-4 sm:shadow-[5px_5px_0_0_rgba(35,26,18,0.1)] dark:sm:shadow-[0_14px_34px_rgba(0,0,0,0.45)]"
                >
                  <div
                    className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-espresso/20 dark:bg-white/25 sm:hidden"
                    aria-hidden="true"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-lg font-bold tracking-tight text-espresso dark:text-[#f5efe6]">
                        Saved cafés
                      </h2>
                      {visibleSaved.length > 0 && (
                        <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-espresso/10 px-1.5 font-mono text-xs font-bold leading-none text-espresso dark:bg-amber-400/20 dark:text-amber-400">
                          {visibleSaved.length}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5">
                      {visibleSaved.length > 0 &&
                        (editingSaved ? (
                          <button
                            type="button"
                            onClick={() => setEditingSaved(false)}
                            className="mr-1 rounded-full bg-espresso/10 px-3 py-1 text-xs font-semibold text-espresso transition hover:bg-espresso/15 dark:bg-white/12 dark:text-[#f5efe6] dark:hover:bg-white/18"
                          >
                            Done
                          </button>
                        ) : (
                          <div ref={savedOverflowRef} className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setSavedOverflowOpen((cur) => !cur)
                              }
                              aria-expanded={savedOverflowOpen}
                              aria-haspopup="menu"
                              aria-label="Saved list options"
                              className="grid size-10 place-items-center rounded-full text-espresso/60 transition hover:bg-espresso/[0.06] hover:text-espresso active:scale-92 dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
                            >
                              <MoreHorizontal className="size-5" />
                            </button>

                            {savedOverflowOpen && (
                              <div
                                role="menu"
                                aria-label="Saved list actions"
                                className="absolute right-0 top-full z-20 mt-1 w-44 rounded-xl border border-espresso/14 bg-white p-1 shadow-lg dark:border-white/14 dark:bg-[#231c16] dark:shadow-[0_12px_28px_rgba(0,0,0,0.5)]"
                              >
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setSavedOverflowOpen(false);
                                    setEditingSaved(true);
                                  }}
                                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-espresso transition hover:bg-espresso/[0.06] dark:text-[#f5efe6] dark:hover:bg-white/10"
                                >
                                  <ListMinus
                                    className="size-4 text-espresso/65 dark:text-[#b8a998]"
                                    aria-hidden="true"
                                  />
                                  <span>Remove items</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    const snapshot = visibleSaved.map(
                                      (cafe, index) => ({ cafe, index }),
                                    );
                                    setSavedOverflowOpen(false);
                                    setEditingSaved(false);
                                    clearSavedCafes();
                                    setRemovedUndo({
                                      label: `Cleared ${snapshot.length} saved café${snapshot.length === 1 ? "" : "s"}`,
                                      entries: snapshot,
                                    });
                                  }}
                                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-rose-700 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                >
                                  <Trash2 className="size-4" aria-hidden="true" />
                                  <span>Clear all</span>
                                </button>
                              </div>
                            )}
                          </div>
                        ))}

                      <button
                        type="button"
                        onClick={closeMenus}
                        aria-label="Close saved cafes"
                        className="-mr-2 grid size-10 place-items-center rounded-full text-espresso/55 transition hover:bg-espresso/[0.06] hover:text-espresso active:scale-92 dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
                      >
                        <X className="size-5" />
                      </button>
                    </div>
                  </div>

                  {!auth.user && auth.loading ? (
                    <div className="mt-3 rounded-2xl bg-[#f4efe6] p-4 text-center dark:bg-[#231c16]">
                      <div className="mx-auto h-4 w-32 animate-pulse rounded bg-espresso/12 dark:bg-white/12" />
                      <div className="mx-auto mt-2 h-3 w-48 animate-pulse rounded bg-espresso/10 dark:bg-white/10" />
                    </div>
                  ) : !auth.user ? (
                    <div className="mt-3 rounded-2xl bg-[#f4efe6] p-4 text-center dark:bg-[#231c16]">
                      <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                        Sign in to save cafés
                      </p>
                      <p className="mt-1 text-xs leading-5 text-espresso/60 dark:text-[#b8a998]">
                        Bookmark cafés with your Google account so your
                        shortlist stays synced across devices.
                      </p>
                      {authError && (
                        <p
                          role="alert"
                          className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-left text-[11px] text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/50 dark:text-amber-200"
                        >
                          {authError}
                        </p>
                      )}
                      <GoogleSignInButton
                        variant="primary"
                        className="mt-3 h-10 w-full text-xs"
                        onError={(message) => setAuthError(message)}
                      />
                    </div>
                  ) : (
                    <>
                      {visibleSaved.length === 0 ? (
                        <div className="mt-3 rounded-2xl border border-dashed border-espresso/15 px-4 py-7 text-center dark:border-white/12">
                          <p className="font-display text-sm font-bold text-espresso/85 dark:text-[#f5efe6]">
                            No saved cafés yet
                          </p>
                          <p className="mt-1 text-xs text-espresso/55 dark:text-[#b8a998]">
                            Tap the bookmark icon on any café to compare hours
                            and routes here.
                          </p>
                        </div>
                      ) : (
                        <ul className="mt-3 max-h-[46dvh] space-y-2.5 overflow-y-auto pr-0.5 sm:max-h-72">
                          {visibleSaved.map((item, index) => {
                            const status = getOsmOpenStatus(
                              item.openingHours,
                              now,
                            );
                            const statusTextClass =
                              SAVED_STATUS_TEXT[status.state];
                            const locationLine =
                              item.address &&
                              item.city &&
                              !item.address
                                .toLowerCase()
                                .includes(item.city.toLowerCase())
                                ? `${item.address}, ${item.city}`
                                : item.address || item.city;
                            const showAddHours =
                              item.kind === "osm" &&
                              status.state === "unavailable";

                            return (
                              <li
                                key={item.id}
                                className="flex items-center gap-3 rounded-2xl border border-espresso/12 bg-white px-4 py-3 transition hover:border-espresso/25 hover:bg-[#faf7f2] dark:border-white/10 dark:bg-[#191410] dark:hover:border-white/20 dark:hover:bg-[#231c16]"
                              >
                                <div className="min-w-0 flex-1">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenSavedCafe(item)}
                                    className="block w-full text-left focus-visible:outline-none"
                                  >
                                    <p className="truncate font-display text-[15px] font-bold leading-snug text-espresso dark:text-[#f5efe6]">
                                      {item.name}
                                    </p>
                                    {locationLine && (
                                      <p className="mt-0.5 truncate text-xs text-espresso/60 dark:text-[#b8a998]">
                                        {locationLine}
                                      </p>
                                    )}
                                  </button>

                                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                    <span
                                      className={`font-medium ${statusTextClass}`}
                                    >
                                      {status.label}
                                    </span>

                                    {showAddHours && (
                                      <Link
                                        href={buildSuggestUrlFromNearby(
                                          savedCafeToFallbackNearby(item),
                                        )}
                                        onClick={closeMenus}
                                        className="font-semibold text-caramel-ink transition hover:underline dark:text-amber-400"
                                      >
                                        Add hours
                                      </Link>
                                    )}
                                  </div>
                                </div>

                                {editingSaved ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      removeSavedCafe(item.id);
                                      setRemovedUndo({
                                        label: `Removed ${item.name}`,
                                        entries: [{ cafe: item, index }],
                                      });
                                    }}
                                    aria-label={`Remove ${item.name} from saved`}
                                    className="grid size-9 shrink-0 place-items-center rounded-full bg-rose-50 text-rose-600 transition hover:bg-rose-100 active:scale-92 dark:bg-rose-950/50 dark:text-rose-400 dark:hover:bg-rose-950/80"
                                  >
                                    <X className="size-4" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenSavedCafe(item)}
                                    aria-label={`Open ${item.name}`}
                                    className="grid size-8 shrink-0 place-items-center rounded-full text-espresso/40 transition hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
                                  >
                                    <ChevronRight className="size-4" />
                                  </button>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {removedUndo && (
                        <div
                          role="status"
                          className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-[#f4efe6] px-3.5 py-2.5 text-xs dark:bg-[#251d17]"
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

                      <Link
                        href="/me"
                        onClick={closeMenus}
                        className="mt-3 flex h-11 w-full items-center justify-center rounded-2xl bg-espresso text-sm font-bold text-cream shadow-sm transition hover:bg-espresso/90 active:scale-[0.99] dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
                      >
                        View all in My Account
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Suggest a cafe CTA (Desktop only; inside drawer on mobile/tablet) */}
            <Link
              href="/suggest"
              onClick={() => setOpenMenu(null)}
              aria-label="Suggest a cafe"
              aria-current={isSuggestRoute ? "page" : undefined}
              className={`hidden h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 text-xs font-semibold transition lg:inline-flex ${isSuggestRoute
                ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                : "border-espresso/18 bg-white text-espresso hover:border-espresso/35 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30"
                }`}
            >
              <span>Suggest a cafe</span>
            </Link>

            {/* Google Account / Sign-in Menu (Desktop only; inside drawer on mobile/tablet) */}
            <div className="relative hidden lg:block">
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setOpenMenu((cur) => (cur === "account" ? null : "account"));
                }}
                aria-expanded={openMenu === "account"}
                aria-haspopup="dialog"
                aria-label={
                  auth.user
                    ? `Account menu for ${auth.user.name}`
                    : "Account and Google sign-in"
                }
                aria-current={pathname === "/me" ? "page" : undefined}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg text-xs font-semibold transition ${auth.user
                  ? "border border-espresso/18 bg-white pl-1.5 pr-2.5 text-espresso hover:border-espresso/35 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30"
                  : "bg-espresso/[0.07] px-3 text-espresso hover:bg-espresso/[0.12] dark:bg-white/10 dark:text-[#f5efe6] dark:hover:bg-white/16"
                  }`}
              >
                {auth.user?.avatarUrl ? (
                  <Image
                    src={auth.user.avatarUrl}
                    alt={auth.user.name}
                    width={24}
                    height={24}
                    className="size-6 rounded-full object-cover"
                  />
                ) : auth.user ? (
                  <span className="grid size-6 place-items-center rounded-full bg-espresso text-[11px] font-bold text-cream">
                    {auth.user.name.charAt(0).toUpperCase()}
                  </span>
                ) : null}
                {auth.user ? (
                  <span className="max-w-[90px] truncate">
                    {auth.user.name.split(" ")[0]}
                  </span>
                ) : auth.loading ? (
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-11 animate-pulse rounded bg-espresso/15 dark:bg-white/15"
                  />
                ) : (
                  <span>Sign in</span>
                )}
                <ChevronDown
                  className={`size-3 text-espresso/45 transition ${openMenu === "account" ? "rotate-180" : ""
                    }`}
                />
              </button>

              {openMenu === "account" && (
                <div
                  role="dialog"
                  aria-label="Account menu"
                  className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-espresso/18 bg-white p-3.5 shadow-[5px_5px_0_0_rgba(35,26,18,0.1)] dark:border-white/15 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)]"
                >
                  {auth.user ? (
                    <>
                      <div className="border-b border-espresso/10 pb-2.5 dark:border-white/10">
                        <p className="truncate font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                          {auth.user.name}
                        </p>
                        {auth.user.email && (
                          <p className="truncate text-[11px] text-espresso/60 dark:text-[#b8a998]">
                            {auth.user.email}
                          </p>
                        )}
                      </div>
                      <div className="mt-2 space-y-1">
                        <Link
                          href="/me"
                          onClick={() => setOpenMenu(null)}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-espresso transition hover:bg-stone-100 dark:text-[#f5efe6] dark:hover:bg-white/8"
                        >
                          <span>My saved &amp; suggestions</span>
                          {savedCafes.length > 0 && (
                            <span className="font-mono text-[11px] text-espresso/60 dark:text-[#b8a998]">
                              {savedCafes.length}
                            </span>
                          )}
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenu(null);
                            void signOutUser().then(() => router.refresh());
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-espresso/70 transition hover:bg-stone-100 hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/8 dark:hover:text-[#f5efe6]"
                        >
                          <LogOut className="size-3.5" />
                          Sign out
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                        Sign in with Google
                      </p>
                      <p className="mt-1 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                        Sync your saved spots across devices and track your cafe
                        suggestions.
                      </p>
                      {authError && (
                        <p
                          role="alert"
                          className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/50 dark:text-amber-200"
                        >
                          {authError}
                        </p>
                      )}
                      <GoogleSignInButton
                        variant="primary"
                        className="mt-3 h-10 w-full text-xs"
                        onError={(message) => setAuthError(message)}
                      />
                      <div className="mt-2.5 flex items-center justify-between border-t border-espresso/10 pt-2.5 dark:border-white/10">
                        <Link
                          href="/me"
                          onClick={() => setOpenMenu(null)}
                          className="text-[11px] font-semibold text-espresso/65 underline-offset-2 hover:text-espresso hover:underline dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
                        >
                          Saved shortlist
                        </Link>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Mobile & Tablet Menu Button */}
            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                setOpenMenu((cur) => (cur === "mobile" ? null : "mobile"));
              }}
              aria-expanded={openMenu === "mobile"}
              aria-controls="mobile-nav-drawer"
              aria-label={
                openMenu === "mobile"
                  ? "Close navigation menu"
                  : "Open navigation menu"
              }
              className={`${headerIconBtnClass(openMenu === "mobile")} lg:hidden`}
            >
              {openMenu === "mobile" ? (
                <X className="size-5" />
              ) : (
                <Menu className="size-5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Native More Sheet */}
      {openMenu === "mobile" && (
        <div
          ref={mobileDrawerRef}
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="kw-sheet-enter kw-sheet-scroll fixed inset-x-0 bottom-0 z-[60] max-h-[88dvh] overflow-y-auto rounded-t-3xl border-t border-espresso/12 bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-2.5 shadow-[0_-16px_40px_rgba(35,26,18,0.18)] dark:border-white/12 dark:bg-[#191410] dark:text-[#f5efe6] dark:shadow-[0_-16px_40px_rgba(0,0,0,0.55)] sm:inset-x-3 sm:bottom-auto sm:top-[68px] sm:mx-auto sm:max-w-md sm:rounded-3xl sm:border sm:p-5 lg:hidden"
        >
          <div
            className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-espresso/20 dark:bg-white/25 sm:hidden"
            aria-hidden="true"
          />

          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold tracking-tight text-espresso dark:text-[#f5efe6]">
              Menu
            </h2>
            <button
              type="button"
              onClick={() => setOpenMenu(null)}
              aria-label="Close menu"
              className="-mr-2 grid size-10 place-items-center rounded-full text-espresso/55 transition hover:bg-espresso/[0.06] hover:text-espresso active:scale-92 dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Account Summary Card or Sign-In Prompt */}
          {auth.user ? (
            <Link
              href="/me"
              onClick={() => setOpenMenu(null)}
              className="mt-3 flex items-center gap-3 rounded-2xl bg-[#f4efe6] px-3.5 py-3 transition hover:bg-[#ece4d8] active:scale-[0.99] dark:bg-[#231c16] dark:hover:bg-[#2b221a]"
            >
              {auth.user.avatarUrl ? (
                <Image
                  src={auth.user.avatarUrl}
                  alt={auth.user.name}
                  width={40}
                  height={40}
                  className="size-10 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-espresso text-sm font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
                  {auth.user.name
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((word) => word.charAt(0).toUpperCase())
                    .join("") || "?"}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                  {auth.user.name}
                </p>
                {auth.user.email && (
                  <p className="truncate text-xs text-espresso/60 dark:text-[#b8a998]">
                    {auth.user.email}
                  </p>
                )}
              </div>
              <ChevronRight
                className="size-4 shrink-0 text-espresso/45 dark:text-[#b8a998]"
                aria-hidden="true"
              />
            </Link>
          ) : auth.loading ? (
            <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[#f4efe6] px-3.5 py-3 dark:bg-[#231c16]">
              <span className="size-10 shrink-0 animate-pulse rounded-full bg-espresso/12 dark:bg-white/12" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="h-3.5 w-28 animate-pulse rounded bg-espresso/12 dark:bg-white/12" />
                <div className="h-3 w-40 animate-pulse rounded bg-espresso/10 dark:bg-white/10" />
              </div>
            </div>
          ) : (
            <div className="mt-3 rounded-2xl bg-[#f4efe6] p-3.5 dark:bg-[#231c16]">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-espresso/10 text-espresso/65 dark:bg-white/10 dark:text-[#d8cdc0]">
                  <User className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                    Sign in to KapeWhere
                  </p>
                  <p className="text-xs text-espresso/60 dark:text-[#b8a998]">
                    Sync saved cafes and track spot suggestions.
                  </p>
                </div>
              </div>
              {authError && (
                <p
                  role="alert"
                  className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/50 dark:text-amber-200"
                >
                  {authError}
                </p>
              )}
              <GoogleSignInButton
                variant="primary"
                className="mt-3 h-10 w-full text-xs"
                onError={(message) => setAuthError(message)}
              />
            </div>
          )}

          {/* Primary User Shortcut */}
          <Link
            href="/me"
            onClick={() => setOpenMenu(null)}
            className="mt-2 flex items-center justify-between rounded-xl px-1 py-3 text-[15px] font-semibold text-espresso transition hover:bg-espresso/[0.04] active:scale-[0.99] dark:text-[#f5efe6] dark:hover:bg-white/[0.05]"
          >
            <span className="inline-flex items-center gap-3">
              <Bookmark
                className="size-5 text-caramel dark:text-amber-400"
                aria-hidden="true"
              />
              <span>Saved and suggestions</span>
            </span>
            {visibleSaved.length > 0 ? (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-espresso px-1.5 font-mono text-xs font-bold leading-none text-cream dark:bg-amber-400 dark:text-[#14100d]">
                {visibleSaved.length > 9 ? "9+" : visibleSaved.length}
              </span>
            ) : (
              <ChevronRight
                className="size-4 text-espresso/40 dark:text-[#b8a998]"
                aria-hidden="true"
              />
            )}
          </Link>

          {/* Learn more Section */}
          <div className="mt-1 border-t border-espresso/10 pt-3.5 dark:border-white/10">
            <p className="px-1 pb-1 text-xs font-medium text-espresso/50 dark:text-[#b8a998]">
              Learn more
            </p>
            <nav
              aria-label="Secondary mobile navigation"
              className="divide-y divide-espresso/10 dark:divide-white/10"
            >
              {(
                [
                  {
                    href: "/blog",
                    label: "Blog",
                    active: isBlogRoute,
                    icon: Newspaper,
                  },
                  {
                    href: "/about",
                    label: "About",
                    active: isAboutRoute,
                    icon: Info,
                  },
                  {
                    href: "/faq",
                    label: "FAQ",
                    active: isFaqRoute,
                    icon: HelpCircle,
                  },
                  {
                    href: "/install",
                    label: "Install app",
                    active: pathname === "/install",
                    icon: Download,
                  },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpenMenu(null)}
                    aria-current={item.active ? "page" : undefined}
                    className={`flex items-center justify-between px-1 py-3 text-[15px] transition active:scale-[0.99] ${item.active
                      ? "font-bold text-espresso dark:text-amber-300"
                      : "font-semibold text-espresso/90 hover:text-espresso dark:text-[#f5efe6] dark:hover:text-white"
                      }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <Icon
                        className="size-5 shrink-0 text-caramel dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                    <ChevronRight
                      className="size-4 shrink-0 text-espresso/40 dark:text-[#b8a998]"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Appearance Switcher */}
          <div className="mt-1 border-t border-espresso/10 pt-3.5 dark:border-white/10">
            <p className="px-1 pb-2 text-xs font-medium text-espresso/50 dark:text-[#b8a998]">
              Appearance
            </p>
            <ThemeToggle variant="menu-item" />
          </div>

          {/* Sign Out */}
          {auth.user && (
            <div className="mt-3.5 border-t border-espresso/10 pt-2 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  void signOutUser().then(() => router.refresh());
                }}
                className="flex w-full items-center gap-3 rounded-xl px-1 py-3 text-left text-[15px] font-medium text-espresso/75 transition hover:bg-espresso/[0.04] hover:text-espresso active:scale-[0.99] dark:text-[#b8a998] dark:hover:bg-white/[0.05] dark:hover:text-[#f5efe6]"
              >
                <LogOut className="size-5 shrink-0" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      )}
      <SignInPromptModal />
    </>
  );
}
