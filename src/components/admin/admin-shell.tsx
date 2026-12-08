"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  BarChart3,
  Coffee,
  ExternalLink,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  ScrollText,
  Users,
  X,
} from "lucide-react";
import BrandLogo from "@/components/brand-logo";
import type { AdminActor } from "@/lib/admin-auth";
import { signOutUser } from "@/lib/auth-client";

interface AdminShellProps {
  actor: AdminActor;
  badges: {
    pendingSuggestions: number;
    openReports: number;
  };
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  {
    href: "/admin/suggestions",
    label: "Suggestions",
    icon: Inbox,
    badgeKey: "pendingSuggestions" as const,
  },
  { href: "/admin/cafes", label: "Cafés", icon: Coffee },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/users", label: "Users", icon: Users },
  {
    href: "/admin/logs",
    label: "Reports & Logs",
    icon: ScrollText,
    badgeKey: "openReports" as const,
  },
];

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/admin": {
    title: "Overview",
    subtitle: "Live platform health, curation queues, and engagement telemetry",
  },
  "/admin/suggestions": {
    title: "Café Suggestions",
    subtitle: "Review community submissions, inspect duplicate matches, and publish",
  },
  "/admin/cafes": {
    title: "Café Management",
    subtitle: "Edit verified listings, photos, opening hours, work specs, and coordinates",
  },
  "/admin/analytics": {
    title: "Analytics & Reports",
    subtitle: "Daily, weekly, and monthly platform activity with CSV and PDF exports",
  },
  "/admin/users": {
    title: "User Management",
    subtitle: "Monitor contributor accounts, review submission history, and manage access",
  },
  "/admin/logs": {
    title: "Reports & Activity Logs",
    subtitle: "Resolve inaccurate listing reports and audit administrative changes",
  },
};

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function AdminShell({ actor, badges, children }: AdminShellProps) {
  const pathname = usePathname() ?? "/admin";
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const refreshTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
      }
    };
  }, []);

  // Use a layout effect (whose cleanup runs immediately when Next.js 16 hides
  // this route inside <Activity mode="hidden">) instead of CSS `:has()`, so
  // public header/footer/nav reliably reappear upon navigating back to `/`.
  // Also enforce light native `color-scheme` while inside the light Admin Console
  // so <select> popups and <input type="time"> icons remain readable even when OS/site is dark.
  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.adminActive = "true";
    root.style.colorScheme = "light";
    return () => {
      delete root.dataset.adminActive;
      root.style.colorScheme = root.classList.contains("dark")
        ? "dark"
        : "light";
    };
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  const meta = PAGE_TITLES[pathname] ?? PAGE_TITLES["/admin"];

  function handleRefresh() {
    setRefreshing(true);
    router.refresh();
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = window.setTimeout(() => {
      setRefreshing(false);
      refreshTimerRef.current = null;
    }, 650);
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const root = document.documentElement;
      delete root.dataset.adminActive;
      root.style.colorScheme = root.classList.contains("dark") ? "dark" : "light";
      await signOutUser();
      router.push("/");
      router.refresh();
    } catch (err) {
      console.error("Admin sign-out failed", err);
      setSigningOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-espresso/12 px-5">
        <Link
          href="/admin"
          onClick={() => setMobileNavOpen(false)}
          className="flex items-center gap-2.5"
        >
          <BrandLogo variant="mark" alt="KapeWhere" className="h-6 w-auto" />
          <div className="leading-tight">
            <span className="block font-display text-sm font-bold text-espresso">
              KapeWhere
            </span>
            <span className="block text-[11px] font-medium text-caramel-ink">
              Developer console
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close sidebar"
          className="grid size-8 place-items-center rounded-lg text-espresso/60 hover:bg-espresso/5 hover:text-espresso lg:hidden"
        >
          <X className="size-4" />
        </button>
      </div>

      <nav aria-label="Admin sections" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const badgeCount = item.badgeKey ? badges[item.badgeKey] : 0;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm transition ${
                active
                  ? "bg-espresso font-semibold text-cream shadow-xs"
                  : "font-medium text-espresso/75 hover:bg-espresso/[0.06] hover:text-espresso"
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-2.5">
                <Icon
                  className={`size-4 shrink-0 ${active ? "text-amber-300" : "text-espresso/55"}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {badgeCount > 0 && (
                <span
                  className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                    active
                      ? "bg-white/15 text-cream"
                      : "bg-amber-100 text-caramel-ink"
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-espresso/12 p-3.5">
        <div className="flex items-center gap-2.5 rounded-xl bg-white/80 px-3 py-2.5 ring-1 ring-espresso/10">
          {actor.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={actor.avatarUrl}
              alt={actor.name}
              width={32}
              height={32}
              className="size-8 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-espresso font-display text-xs font-bold text-cream">
              {actor.name.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-espresso">
              {actor.name}
            </p>
            {actor.email && (
              <p className="truncate text-[11px] text-espresso/55">
                {actor.email}
              </p>
            )}
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          <Link
            href="/"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-2.5 text-xs font-medium text-espresso/80 transition hover:border-espresso/30 hover:text-espresso"
          >
            <ExternalLink className="size-3.5 text-espresso/55" />
            Public site
          </Link>
          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-2.5 text-xs font-medium text-espresso/80 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 disabled:opacity-60"
          >
            <LogOut className="size-3.5 text-espresso/55" />
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      data-admin-shell="true"
      className="flex min-h-dvh bg-cream text-espresso"
    >
      {/* Desktop Sidebar */}
      <aside
        data-admin-no-print=""
        className="hidden w-64 shrink-0 border-r border-espresso/12 bg-[#f4efe6]/85 lg:sticky lg:top-0 lg:block lg:h-dvh"
      >
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation"
          data-admin-no-print=""
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            aria-hidden="true"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-espresso/35 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#f4efe6] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          data-admin-no-print=""
          className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-espresso/12 bg-cream/95 px-4 backdrop-blur-md sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation sidebar"
              className="grid size-9 shrink-0 place-items-center rounded-lg border border-espresso/15 bg-white text-espresso hover:border-espresso/30 lg:hidden"
            >
              <Menu className="size-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold leading-tight text-espresso sm:text-xl">
                {meta.title}
              </h1>
              <p className="hidden truncate text-xs text-espresso/60 sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              aria-label="Refresh page data"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-3 text-xs font-semibold text-espresso/80 transition hover:border-espresso/30 hover:text-espresso"
            >
              <RefreshCw
                className={`size-3.5 text-caramel ${refreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <Link
              href="/admin/cafes?new=1"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-espresso px-3.5 text-xs font-semibold text-cream transition hover:bg-espresso/90"
            >
              Add café
            </Link>
          </div>
        </header>

        <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </div>
      </div>
    </div>
  );
}
