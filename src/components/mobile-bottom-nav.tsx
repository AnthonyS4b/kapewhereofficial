"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Coffee, Compass, Home, PlusCircle, User } from "lucide-react";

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

  return (
    <nav
      aria-label="Mobile app navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-espresso/15 bg-cream/95 pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-4px_16px_rgba(35,26,18,0.06)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto grid h-14 max-w-lg grid-cols-5">
        {TABS.map((tab) => {
          const active = tab.match(pathname);
          const Icon = tab.icon;
          return (
            <li key={tab.href} className="min-w-0">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex h-full flex-col items-center justify-center gap-0.5 px-1 text-[10px] transition active:scale-95 touch-manipulation ${
                  active
                    ? "font-semibold text-caramel-ink"
                    : "font-medium text-espresso/65 hover:text-espresso"
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-7 rounded-b-full bg-caramel"
                  />
                )}
                <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                <span className="truncate">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
