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
  BookOpen,
  Bookmark,
  ChevronDown,
  Compass,
  HelpCircle,
  Info,
  LogOut,
  MapPin,
  Menu,
  Plus,
  X,
} from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { OsmStatusBadge } from "@/components/osm-status-badge";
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
import { getOsmOpenStatus } from "@/lib/nearby";
import {
  clearSavedCafes,
  removeSavedCafe,
  useSavedCafes,
  type SavedCafe,
} from "@/lib/saved-cafes";

type HeaderMenu = "saved" | "account" | "mobile" | null;

export default function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const navRef = useRef<HTMLDivElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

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
  const [confirmClearSaved, setConfirmClearSaved] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    if (openMenu !== "saved") return;
    const frame = window.requestAnimationFrame(() => setNow(new Date()));
    return () => window.cancelAnimationFrame(frame);
  }, [openMenu]);

  useEffect(() => {
    if (openMenu !== "mobile") return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const media = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMenuState(null);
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
        (target && navRef.current?.contains(target)) ||
        (target && mobileDrawerRef.current?.contains(target)) ||
        (target && backdropRef.current?.contains(target))
      ) {
        return;
      }
      setMenuState(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        setMenuState(null);
      }
    };

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, { capture: true });
    };
  }, [openMenu]);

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

  const drawerLinkClass = (active: boolean) =>
    `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm transition ${active
      ? "bg-espresso/[0.08] font-semibold text-espresso dark:bg-white/12 dark:text-[#f5efe6]"
      : "font-medium text-espresso/80 hover:bg-stone-100 hover:text-espresso dark:text-[#d8cdc0] dark:hover:bg-white/8 dark:hover:text-[#f5efe6]"
    }`;

  return (
    <>
      {(openMenu === "mobile" || openMenu === "saved") && (
        <div
          ref={backdropRef}
          aria-hidden="true"
          onClick={(event) => {
            event.stopPropagation();
            setOpenMenu(null);
          }}
          className={
            openMenu === "mobile"
              ? "fixed inset-0 z-[55] bg-espresso/30 lg:hidden"
              : "fixed inset-0 z-[55] bg-espresso/25 sm:hidden"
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
          className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4"
        >
          {/* Left Zone: Brand */}
          <div className="flex shrink-0 items-center">
            <Link
              href="/"
              onClick={handleBrandClick}
              aria-label="KapeWhere home"
              className="flex shrink-0 items-center"
            >
              <BrandLogo preload className="h-7 w-auto sm:h-9" />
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
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle />

            {/* Saved Cafes Shortlist (all screens) */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenMenu((cur) => (cur === "saved" ? null : "saved"))
                }
                aria-expanded={openMenu === "saved"}
                aria-haspopup="dialog"
                aria-label={`Saved cafes (${visibleSaved.length})`}
                className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition sm:h-9 sm:px-2.5 ${openMenu === "saved"
                  ? "border-espresso/25 bg-white text-espresso dark:border-white/25 dark:bg-[#231b16] dark:text-[#f5efe6]"
                  : "border-espresso/14 bg-white/80 text-espresso/80 hover:border-espresso/30 hover:bg-white hover:text-espresso lg:border-transparent lg:bg-transparent lg:text-espresso/75 lg:hover:border-transparent lg:hover:bg-espresso/[0.05] dark:border-white/14 dark:bg-[#231b16] dark:text-[#f5efe6]/80 dark:hover:border-white/25 dark:hover:bg-[#2b211b] dark:hover:text-[#f5efe6] dark:lg:border-transparent dark:lg:bg-transparent dark:lg:hover:bg-white/10"
                  }`}
              >
                <Bookmark
                  className={`size-3.5 ${visibleSaved.length > 0
                    ? "fill-caramel text-caramel dark:fill-amber-400 dark:text-amber-400"
                    : "text-espresso/65 dark:text-[#b8a998]"
                    }`}
                />
                <span className="hidden lg:inline">Saved</span>
                {visibleSaved.length > 0 && (
                  <span className="rounded-md bg-espresso px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-cream dark:bg-amber-400 dark:text-[#14100d]">
                    {visibleSaved.length}
                  </span>
                )}
              </button>

              {openMenu === "saved" && (
                <div
                  role="dialog"
                  aria-label="Saved cafes shortlist"
                  className="pwa-saved-menu-top fixed inset-x-3 z-[60] max-h-[calc(100dvh-5.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] overflow-y-auto rounded-xl border border-espresso/18 bg-white p-3.5 shadow-[5px_5px_0_0_rgba(35,26,18,0.1)] dark:border-white/15 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] sm:absolute sm:inset-x-auto sm:right-0 sm:mt-2 sm:max-h-none sm:w-80 sm:overflow-visible"
                >
                  <div className="flex items-center justify-between border-b border-espresso/12 pb-2.5 dark:border-white/12">
                    <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                      Saved cafes ({visibleSaved.length})
                    </p>
                    <div className="flex items-center gap-1.5">
                      {visibleSaved.length > 0 && (
                        confirmClearSaved ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                clearSavedCafes();
                                setConfirmClearSaved(false);
                              }}
                              className="rounded-md bg-rose-700 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-rose-800"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmClearSaved(false)}
                              className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-espresso/60 hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmClearSaved(true)}
                            className="text-[11px] font-semibold text-espresso/55 transition hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
                          >
                            Clear all
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        onClick={() => setOpenMenu(null)}
                        aria-label="Close saved cafes"
                        className="grid size-8 place-items-center rounded-md text-espresso/45 hover:bg-espresso/5 hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6] sm:size-6"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  {!auth.user ? (
                    <div className="px-2 py-5 text-center">
                      <p className="text-xs font-semibold text-espresso dark:text-[#f5efe6]">
                        Sign in to save cafes
                      </p>
                      <p className="mt-1 text-[11px] leading-4 text-espresso/60 dark:text-[#b8a998]">
                        Bookmark cafes with your Google account so your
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
                        className="mt-3 h-9 w-full text-xs"
                        onError={(message) => setAuthError(message)}
                      />
                    </div>
                  ) : visibleSaved.length === 0 ? (
                    <div className="px-2 py-6 text-center">
                      <p className="text-xs font-medium text-espresso/75 dark:text-[#f5efe6]">
                        No saved cafes yet
                      </p>
                      <p className="mt-1 text-[11px] text-espresso/55 dark:text-[#b8a998]">
                        Tap the bookmark icon on any cafe to compare routes and
                        hours here.
                      </p>
                    </div>
                  ) : (
                    <>
                      <ul className="mt-2.5 max-h-72 space-y-1.5 overflow-y-auto pr-0.5">
                        {visibleSaved.map((item) => {
                          const osmStatus =
                            item.kind === "osm"
                              ? getOsmOpenStatus(item.openingHours, now)
                              : null;
                          return (
                            <li
                              key={item.id}
                              className="flex items-start justify-between gap-2 rounded-lg border border-espresso/10 bg-[#faf7f2]/70 p-2 transition hover:border-espresso/25 hover:bg-white dark:border-white/12 dark:bg-[#251d17] dark:hover:border-white/25 dark:hover:bg-[#2c221b]"
                            >
                              <button
                                type="button"
                                onClick={() => handleOpenSavedCafe(item)}
                                className="min-w-0 flex-1 text-left"
                              >
                                <p className="truncate font-display text-xs font-bold text-espresso dark:text-[#f5efe6]">
                                  {item.name}
                                </p>
                                <p className="mt-0.5 truncate text-[11px] text-espresso/60 dark:text-[#b8a998]">
                                  {item.address}
                                  {item.city ? `, ${item.city}` : ""}
                                </p>
                                {osmStatus && (
                                  <div className="mt-1">
                                    <OsmStatusBadge status={osmStatus} />
                                  </div>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => removeSavedCafe(item.id)}
                                aria-label={`Remove ${item.name} from saved`}
                                className="grid size-8 shrink-0 place-items-center rounded-md text-espresso/40 transition hover:bg-stone-200/60 hover:text-espresso dark:text-[#b8a998]/70 dark:hover:bg-white/10 dark:hover:text-[#f5efe6] sm:size-6"
                              >
                                <X className="size-3.5" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                      <div className="mt-2.5 border-t border-espresso/10 pt-2 text-right dark:border-white/10">
                        <Link
                          href="/me"
                          onClick={() => setOpenMenu(null)}
                          className="text-[11px] font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                        >
                          Manage all on My Account
                        </Link>
                      </div>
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
              className={`grid size-10 place-items-center rounded-lg border transition sm:size-9 lg:hidden ${openMenu === "mobile"
                ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                : "border-espresso/16 bg-white text-espresso hover:border-espresso/35 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:hover:border-white/30"
                }`}
            >
              {openMenu === "mobile" ? (
                <X className="size-4" />
              ) : (
                <Menu className="size-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Navigation Drawer (rendered outside <header> for reliable viewport fixed positioning) */}
      {openMenu === "mobile" && (
        <div
          ref={mobileDrawerRef}
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          className="pwa-mobile-menu-top fixed inset-x-3 z-[60] max-h-[calc(100dvh-5.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] overflow-y-auto overscroll-contain rounded-xl border border-espresso/18 bg-white p-3.5 shadow-[5px_5px_0_0_rgba(35,26,18,0.12)] dark:border-white/15 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)] lg:hidden"
        >
          <p className="px-2.5 pb-1.5 text-xs font-semibold text-espresso/55 dark:text-[#b8a998]">
            Explore KapeWhere
          </p>

          <nav aria-label="Mobile navigation" className="space-y-1">
            <Link
              href="/"
              onClick={handleBrandClick}
              aria-current={isHomeRoute ? "page" : undefined}
              className={drawerLinkClass(isHomeRoute)}
            >
              <span className="inline-flex items-center gap-2.5">
                <BrandLogo variant="mark" alt="" className="h-4 w-auto" />
                <span>Home</span>
              </span>
              <span className="text-[11px] font-normal text-espresso/45 dark:text-[#b8a998]/70">
                Overview
              </span>
            </Link>

            <Link
              href="/explore"
              onClick={(event) => handleExploreClick(event, true)}
              aria-current={
                isExploreRoute && !openNowActive ? "page" : undefined
              }
              className={drawerLinkClass(isExploreRoute && !openNowActive)}
            >
              <span className="inline-flex items-center gap-2.5">
                <Compass className="size-4 text-caramel dark:text-amber-400" />
                <span>Explore</span>
              </span>
              <span className="text-[11px] font-normal text-espresso/45 dark:text-[#b8a998]/70">
                Map &amp; routes
              </span>
            </Link>

            <Link
              href="/cafes"
              onClick={() => setOpenMenu(null)}
              aria-current={isCafesRoute ? "page" : undefined}
              className={drawerLinkClass(isCafesRoute)}
            >
              <span className="inline-flex items-center gap-2.5">
                <MapPin className="size-4 text-caramel dark:text-amber-400" />
                <span>All Cafés</span>
              </span>
              <span className="text-[11px] font-normal text-espresso/45 dark:text-[#b8a998]/70">
                By district
              </span>
            </Link>

            <button
              type="button"
              onClick={handleOpenNowToggle}
              aria-pressed={isExploreRoute && openNowActive}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${isExploreRoute && openNowActive
                ? "bg-emerald-50 font-semibold text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "font-medium text-espresso/80 hover:bg-stone-100 hover:text-espresso dark:text-[#d8cdc0] dark:hover:bg-white/8 dark:hover:text-[#f5efe6]"
                }`}
            >
              <span>Open now</span>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${isExploreRoute && openNowActive
                  ? "bg-emerald-700 text-white"
                  : "bg-stone-100 text-espresso/60 dark:bg-[#251d17] dark:text-[#b8a998]"
                  }`}
              >
                {isExploreRoute && openNowActive ? "On" : "Off"}
              </span>
            </button>

            <Link
              href="/suggest"
              onClick={() => setOpenMenu(null)}
              aria-current={isSuggestRoute ? "page" : undefined}
              className={drawerLinkClass(isSuggestRoute)}
            >
              <span className="inline-flex items-center gap-2.5">
                <Plus className="size-4 text-caramel dark:text-amber-400" />
                <span>Suggest a cafe</span>
              </span>
              <span className="text-[11px] font-normal text-espresso/45 dark:text-[#b8a998]/70">
                Add a spot
              </span>
            </Link>

            <Link
              href="/blog"
              onClick={() => setOpenMenu(null)}
              aria-current={isBlogRoute ? "page" : undefined}
              className={drawerLinkClass(isBlogRoute)}
            >
              <span className="inline-flex items-center gap-2.5">
                <BookOpen className="size-4 text-caramel dark:text-amber-400" />
                <span>Blog</span>
              </span>
              <span className="text-xs font-normal text-espresso/50 dark:text-[#b8a998]/70">
                Field notes
              </span>
            </Link>

            <Link
              href="/about"
              onClick={() => setOpenMenu(null)}
              aria-current={isAboutRoute ? "page" : undefined}
              className={drawerLinkClass(isAboutRoute)}
            >
              <span className="inline-flex items-center gap-2.5">
                <Info className="size-4 text-caramel dark:text-amber-400" />
                <span>About</span>
              </span>
              <span className="text-[11px] font-normal text-espresso/45 dark:text-[#b8a998]/70">
                How it works
              </span>
            </Link>

            <Link
              href="/faq"
              onClick={() => setOpenMenu(null)}
              aria-current={isFaqRoute ? "page" : undefined}
              className={drawerLinkClass(isFaqRoute)}
            >
              <span className="inline-flex items-center gap-2.5">
                <HelpCircle className="size-4 text-caramel dark:text-amber-400" />
                <span>FAQ</span>
              </span>
              <span className="text-[11px] font-normal text-espresso/45 dark:text-[#b8a998]/70">
                Answers
              </span>
            </Link>
          </nav>

          <div className="mt-3 border-t border-espresso/12 pt-3 dark:border-white/12">
            <p className="px-2.5 pb-2 text-xs font-semibold text-espresso/55 dark:text-[#b8a998]">
              Appearance
            </p>
            <ThemeToggle variant="menu-item" />
          </div>

          <div className="mt-3 border-t border-espresso/12 pt-3 dark:border-white/12">
            <p className="px-2.5 pb-2 text-xs font-semibold text-espresso/55 dark:text-[#b8a998]">
              Account
            </p>

            {auth.user ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5 rounded-xl bg-stone-50 px-3 py-2 dark:bg-[#251d17]">
                  {auth.user.avatarUrl ? (
                    <Image
                      src={auth.user.avatarUrl}
                      alt={auth.user.name}
                      width={32}
                      height={32}
                      className="size-8 rounded-full object-cover"
                    />
                  ) : (
                    <span className="grid size-8 place-items-center rounded-full bg-espresso text-xs font-bold text-cream dark:bg-amber-400 dark:text-[#14100d]">
                      {auth.user.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-xs font-bold text-espresso dark:text-[#f5efe6]">
                      {auth.user.name}
                    </p>
                    {auth.user.email && (
                      <p className="truncate text-[11px] text-espresso/60 dark:text-[#b8a998]">
                        {auth.user.email}
                      </p>
                    )}
                  </div>
                </div>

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
            ) : (
              <div className="px-1">
                <p className="px-1.5 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                  Sign in with Google to save cafes across devices and
                  suggest new spots.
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
                  className="mt-2.5 h-10 w-full text-xs"
                  onError={(message) => setAuthError(message)}
                />
              </div>
            )}
          </div>
        </div>
      )}
      <SignInPromptModal />
    </>
  );
}
