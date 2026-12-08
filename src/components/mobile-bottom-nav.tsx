"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type MouseEvent } from "react";
import { useAuthSession } from "@/lib/auth-client";
import {
  getAreaIndicatorSnapshot,
  getServerAreaIndicatorSnapshot,
  RESET_EXPLORER_EVENT,
  subscribeAreaIndicator,
} from "@/lib/explorer-nav";
import { useSavedCafes } from "@/lib/saved-cafes";

interface NavIconProps {
  className?: string;
  strokeWidth?: number;
}

function CupHouseIcon({ className = "", strokeWidth = 2 }: NavIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M2.5 10 11.5 3l9 7" />
      <path d="M5 8.2v6.3c0 4.3 2.9 6.5 6.5 6.5s6.5-2.2 6.5-6.5V8.2" />
      <path d="M9.5 20.8v-4.2a2 2 0 0 1 4 0v4.2" />
      <path d="M18 12.2h1.4a2.2 2.2 0 0 1 0 4.4H18" />
    </svg>
  );
}

function PinCupIcon({ className = "", strokeWidth = 2 }: NavIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 21.8s7.5-6.6 7.5-12.1a7.5 7.5 0 1 0-15 0c0 5.5 7.5 12.1 7.5 12.1Z" />
      <path d="M8.6 8h5.6v2.5a2.8 2.8 0 0 1-5.6 0V8Z" />
      <path d="M14.2 8.6h1a1.2 1.2 0 0 1 0 2.4h-1" />
    </svg>
  );
}

function CoffeeSaucerIcon({ className = "", strokeWidth = 2 }: NavIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M9.2 6.2c-.5-1.2.8-2 .4-3.4" />
      <path d="M13.6 6.2c-.5-1.2.8-2 .4-3.4" />
      <path d="M5 8.5h12v3.8a6 6 0 0 1-12 0V8.5Z" />
      <path d="M17 10h1.9a2.1 2.1 0 0 1 0 4.2H17" />
      <path d="M4.2 21h13.6" />
    </svg>
  );
}

function SuggestSpotIcon({ className = "", strokeWidth = 2 }: NavIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="2.75" y="2.75" width="18.5" height="18.5" rx="5.75" />
      <path d="M12 8v8" />
      <path d="M8 12h8" />
    </svg>
  );
}

function AccountIcon({ className = "", strokeWidth = 2 }: NavIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="7.8" r="3.8" />
      <path d="M4.2 20.4c.8-3.8 3.8-5.6 7.8-5.6s7 1.8 7.8 5.6" />
    </svg>
  );
}

const TABS = [
  {
    href: "/",
    label: "Home",
    icon: CupHouseIcon,
    match: (p: string) => p === "/",
  },
  {
    href: "/explore",
    label: "Explore",
    icon: PinCupIcon,
    match: (p: string) => p.startsWith("/explore"),
  },
  {
    href: "/cafes",
    label: "Cafés",
    icon: CoffeeSaucerIcon,
    match: (p: string) => p.startsWith("/cafes"),
  },
  {
    href: "/suggest",
    label: "Suggest",
    icon: SuggestSpotIcon,
    match: (p: string) => p.startsWith("/suggest"),
  },
  {
    href: "/me",
    label: "Account",
    icon: AccountIcon,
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
    try {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(8);
      }
    } catch {
      // Ignore if vibration is blocked.
    }

    if (pathname !== href) return;

    event.preventDefault();
    if (href === "/explore") {
      window.dispatchEvent(new Event(RESET_EXPLORER_EVENT));
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <nav
      aria-label="Mobile app navigation"
      className="pointer-events-none fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] z-30 select-none lg:hidden print:hidden"
    >
      <ul className="pointer-events-auto mx-auto grid h-[66px] max-w-md grid-cols-5 items-center rounded-[22px] border border-espresso/15 bg-[#FAF7F2]/92 px-1.5 py-1 shadow-[0_14px_34px_-10px_rgba(35,26,18,0.22),0_2px_8px_rgba(35,26,18,0.08)] backdrop-blur-xl supports-[backdrop-filter]:bg-[#FAF7F2]/85 dark:border-white/15 dark:bg-[#191410]/92 dark:shadow-[0_16px_38px_rgba(0,0,0,0.55)] dark:supports-[backdrop-filter]:bg-[#191410]/85">
        {TABS.map((tab) => {
          const active = tab.match(pathname);
          const Icon = tab.icon;
          const isExplore = tab.href === "/explore";
          const isAccount = tab.href === "/me";
          const hasUserAvatar = isAccount && Boolean(auth.user);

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
                className="group relative flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel touch-manipulation"
              >
                <span
                  className={`relative grid h-8 w-[52px] place-items-center rounded-full transition-all duration-150 group-active:scale-92 ${
                    hasUserAvatar
                      ? "bg-transparent group-hover:bg-espresso/[0.06] dark:group-hover:bg-white/10"
                      : active
                        ? "bg-espresso text-cream shadow-[0_2px_8px_rgba(35,26,18,0.22)] dark:bg-amber-400 dark:text-[#14100d]"
                        : "bg-transparent text-espresso/60 group-hover:bg-espresso/[0.06] group-hover:text-espresso dark:text-[#b8a998] dark:group-hover:bg-white/10 dark:group-hover:text-[#f5efe6]"
                  }`}
                >
                  {isAccount && auth.user ? (
                    auth.user.avatarUrl ? (
                      <Image
                        src={auth.user.avatarUrl}
                        alt=""
                        width={24}
                        height={24}
                        className={`size-6 rounded-full object-cover transition ${
                          active
                            ? "ring-2 ring-espresso ring-offset-2 ring-offset-[#FAF7F2] dark:ring-amber-400 dark:ring-offset-[#191410]"
                            : "ring-1 ring-espresso/20 dark:ring-white/20"
                        }`}
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`grid size-6 place-items-center rounded-full text-[11px] font-bold transition ${
                          active
                            ? "bg-espresso text-cream ring-2 ring-espresso ring-offset-2 ring-offset-[#FAF7F2] dark:bg-amber-400 dark:text-[#14100d] dark:ring-amber-400 dark:ring-offset-[#191410]"
                            : "bg-espresso/12 text-espresso dark:bg-white/14 dark:text-[#f5efe6]"
                        }`}
                      >
                        {auth.user.name.charAt(0).toUpperCase()}
                      </span>
                    )
                  ) : (
                    <Icon
                      className="size-6 shrink-0"
                      strokeWidth={active ? 2.15 : 1.9}
                    />
                  )}

                  {isExplore && area.active && (
                    <span
                      aria-hidden="true"
                      className={`absolute right-2.5 top-1 size-2 rounded-full ring-2 ${
                        area.isGps ? "bg-emerald-500" : "bg-caramel"
                      } ${active ? "ring-espresso dark:ring-amber-400" : "ring-[#FAF7F2] dark:ring-[#191410]"}`}
                    />
                  )}

                  {isAccount && savedCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-espresso px-1 font-mono text-[9px] font-bold leading-none text-cream ring-2 ring-[#FAF7F2] dark:bg-amber-400 dark:text-[#14100d] dark:ring-[#191410]"
                    >
                      {savedCount > 9 ? "9+" : savedCount}
                    </span>
                  )}
                </span>

                <span
                  className={`max-w-full truncate text-[10.5px] leading-[1.2] tracking-[0.005em] transition-colors ${
                    active
                      ? "font-semibold text-espresso dark:text-[#f5efe6]"
                      : "font-medium text-espresso/65 group-hover:text-espresso dark:text-[#b8a998] dark:group-hover:text-[#f5efe6]"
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
