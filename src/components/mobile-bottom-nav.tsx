"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
<<<<<<< Updated upstream
import { useSyncExternalStore, type MouseEvent } from "react";
import { Coffee, Compass, Home, PlusCircle, User } from "lucide-react";
import { useAuthSession } from "@/lib/auth-client";
import {
  getAreaIndicatorSnapshot,
  getServerAreaIndicatorSnapshot,
  RESET_EXPLORER_EVENT,
  subscribeAreaIndicator,
} from "@/lib/explorer-nav";
import { useSavedCafes } from "@/lib/saved-cafes";
=======
import type { MouseEvent } from "react";
import { Coffee, Compass, Home, PlusCircle, User } from "lucide-react";
import { RESET_EXPLORER_EVENT } from "@/lib/explorer-nav";
>>>>>>> Stashed changes

const TABS = [
  { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
  {
    href: "/explore",
    label: "Explore",
    icon: Compass,
    match: (p: string) => p.startsWith("/explore"),
  },
  {
    href: "/cafes",
    label: "Cafés",
    icon: Coffee,
    match: (p: string) => p.startsWith("/cafes"),
  },
  {
    href: "/suggest",
    label: "Suggest",
    icon: PlusCircle,
    match: (p: string) => p.startsWith("/suggest"),
  },
  {
    href: "/me",
    label: "Account",
    icon: User,
    match: (p: string) => p.startsWith("/me"),
  },
] as const;

export default function MobileBottomNav() {
  const pathname = usePathname() ?? "/";
  const auth = useAuthSession();
  const savedCafes = useSavedCafes();
  const area = useSyncExternalStore(
    subscribeAreaIndicator,
    getAreaIndicatorSnapshot,
    getServerAreaIndicatorSnapshot,
  );

  const savedCount = auth.user ? savedCafes.length : 0;

  function handleTabClick(
    event: MouseEvent<HTMLAnchorElement>,
    href: string,
  ) {
    if (pathname !== href) return;

    event.preventDefault();
    if (href === "/explore") {
      window.dispatchEvent(new Event(RESET_EXPLORER_EVENT));
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleTabClick(
    event: MouseEvent<HTMLAnchorElement>,
    href: (typeof TABS)[number]["href"],
  ) {
    if (href === "/" && pathname === "/") {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (href === "/explore" && pathname === "/explore") {
      event.preventDefault();
      window.dispatchEvent(new Event(RESET_EXPLORER_EVENT));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <nav
      aria-label="Mobile app navigation"
<<<<<<< Updated upstream
      className="fixed inset-x-0 bottom-0 z-40 border-t border-espresso/12 bg-[#FAF7F2]/92 pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-8px_24px_-12px_rgba(35,26,18,0.14)] backdrop-blur-xl supports-[backdrop-filter]:bg-[#FAF7F2]/85 lg:hidden print:hidden"
=======
      className="fixed inset-x-0 bottom-0 z-30 border-t border-espresso/15 bg-cream/95 pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-4px_16px_rgba(35,26,18,0.06)] backdrop-blur-md lg:hidden"
>>>>>>> Stashed changes
    >
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1.5">
        {TABS.map((tab) => {
          const active = tab.match(pathname);
          const Icon = tab.icon;
          const isExplore = tab.href === "/explore";
          const isAccount = tab.href === "/me";

          return (
            <li key={tab.href} className="h-full min-w-0">
              <Link
                href={tab.href}
                onClick={(event) => handleTabClick(event, tab.href)}
                aria-current={active ? "page" : undefined}
                aria-label={
                  isAccount && savedCount > 0
                    ? `${tab.label} (${savedCount} saved)`
                    : isExplore && area.active && area.label
                      ? `${tab.label} (${area.label})`
                      : tab.label
                }
                className="group relative flex h-full w-full flex-col items-center justify-center gap-1 rounded-xl px-0.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel touch-manipulation"
              >
                <span
                  className={`relative grid h-7 w-12 place-items-center rounded-full transition-all duration-150 group-active:scale-92 ${
                    active
                      ? "bg-espresso text-cream shadow-[0_2px_8px_rgba(35,26,18,0.22)]"
                      : "bg-transparent text-espresso/60 group-hover:bg-espresso/[0.06] group-hover:text-espresso"
                  }`}
                >
                  {isAccount && auth.user ? (
                    auth.user.avatarUrl ? (
                      <Image
                        src={auth.user.avatarUrl}
                        alt=""
                        width={20}
                        height={20}
                        className={`size-5 rounded-full object-cover ring-1 ${
                          active ? "ring-cream/70" : "ring-espresso/20"
                        }`}
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`grid size-5 place-items-center rounded-full text-[10px] font-bold ${
                          active
                            ? "bg-cream text-espresso"
                            : "bg-espresso/12 text-espresso"
                        }`}
                      >
                        {auth.user.name.charAt(0).toUpperCase()}
                      </span>
                    )
                  ) : (
                    <Icon
                      className="size-[18px] shrink-0"
                      strokeWidth={active ? 2.25 : 1.75}
                      aria-hidden="true"
                    />
                  )}

                  {isExplore && area.active && (
                    <span
                      aria-hidden="true"
                      className={`absolute right-2 top-1 size-2 rounded-full ring-2 ${
                        area.isGps ? "bg-emerald-500" : "bg-caramel"
                      } ${active ? "ring-espresso" : "ring-[#FAF7F2]"}`}
                    />
                  )}

                  {isAccount && savedCount > 0 && (
                    <span
                      aria-hidden="true"
                      className={`absolute -top-0.5 right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-caramel px-1 font-mono text-[9px] font-bold leading-none text-white ring-2 ${
                        active ? "ring-espresso" : "ring-[#FAF7F2]"
                      }`}
                    >
                      {savedCount > 9 ? "9+" : savedCount}
                    </span>
                  )}
                </span>

                <span
                  className={`max-w-full truncate text-[11px] leading-none tracking-[-0.01em] transition-colors ${
                    active
                      ? "font-semibold text-espresso"
                      : "font-medium text-espresso/65 group-hover:text-espresso"
                  }`}
                >
                  {tab.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
