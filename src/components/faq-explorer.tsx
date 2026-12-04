"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Compass,
  Plus,
  Search,
  X,
} from "lucide-react";
import FaqAccordion from "@/components/faq-accordion";
import {
  FAQ_CATEGORIES,
  FAQ_ITEMS,
  type FaqCategory,
} from "@/data/faq-items";

type CategoryFilter = "All" | FaqCategory;

export default function FaqExplorer() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("All");
  const [openIds, setOpenIds] = useState<string[]>([FAQ_ITEMS[0].id]);

  // Open deep-linked question when landing on /faq#question-id
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return;
    const match = FAQ_ITEMS.find((item) => item.id === hash);
    if (!match) return;

    const frame = window.requestAnimationFrame(() => {
      setActiveCategory("All");
      setOpenIds((prev) =>
        prev.includes(match.id) ? prev : [...prev, match.id],
      );
      document.getElementById(match.id)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const categoryCounts = useMemo(() => {
    const counts = new Map<CategoryFilter, number>();
    counts.set("All", FAQ_ITEMS.length);
    for (const category of FAQ_CATEGORIES) {
      counts.set(
        category,
        FAQ_ITEMS.filter((item) => item.category === category).length,
      );
    }
    return counts;
  }, []);

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;

  const filtered = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (activeCategory !== "All" && item.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, trimmedQuery]);

  const groupedSections = useMemo(() => {
    if (activeCategory !== "All" || isSearching) return null;
    let runningIndex = 1;
    return FAQ_CATEGORIES.map((category) => {
      const items = FAQ_ITEMS.filter((item) => item.category === category);
      const startIndex = runningIndex;
      runningIndex += items.length;
      return { category, items, startIndex };
    }).filter((group) => group.items.length > 0);
  }, [activeCategory, isSearching]);

  const visibleIds = useMemo(() => filtered.map((item) => item.id), [filtered]);
  const allVisibleOpen =
    visibleIds.length > 0 && visibleIds.every((id) => openIds.includes(id));

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    const q = nextQuery.trim().toLowerCase();
    if (!q) {
      setOpenIds([FAQ_ITEMS[0].id]);
      return;
    }
    const matchingIds = FAQ_ITEMS.filter((item) => {
      if (activeCategory !== "All" && item.category !== activeCategory) {
        return false;
      }
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    }).map((item) => item.id);
    setOpenIds(matchingIds);
  }

  function handleSelectCategory(category: CategoryFilter) {
    setActiveCategory(category);
    const q = trimmedQuery.toLowerCase();
    if (!q) return;
    const matchingIds = FAQ_ITEMS.filter((item) => {
      if (category !== "All" && item.category !== category) {
        return false;
      }
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    }).map((item) => item.id);
    setOpenIds(matchingIds);
  }

  function handleToggleItem(id: string) {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleToggleAll() {
    if (allVisibleOpen) {
      setOpenIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setOpenIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  }

  function resetFilters() {
    setQuery("");
    setActiveCategory("All");
    setOpenIds([FAQ_ITEMS[0].id]);
  }

  const filterTabs: readonly CategoryFilter[] = ["All", ...FAQ_CATEGORIES];

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-12">
      {/* Search + Category Controls */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-espresso/45 dark:text-[#b8a998]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
              placeholder="Search questions (e.g. Wi-Fi, hours, Work Score, GPS)"
              aria-label="Search frequently asked questions"
              className="h-11 w-full rounded-xl border border-espresso/18 bg-white pl-10 pr-10 text-sm text-espresso outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:ring-3 focus:ring-caramel/15 dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6] dark:placeholder:text-[#b8a998]/70 dark:focus:border-amber-400 dark:focus:ring-amber-400/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => handleQueryChange("")}
                aria-label="Clear FAQ search"
                className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-espresso/45 transition hover:bg-espresso/5 hover:text-espresso dark:text-[#b8a998] dark:hover:bg-white/10 dark:hover:text-[#f5efe6]"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <span className="font-mono text-xs text-espresso/60 dark:text-[#b8a998]">
              {filtered.length}{" "}
              {filtered.length === 1 ? "question" : "questions"}
            </span>
            {filtered.length > 1 && (
              <button
                type="button"
                onClick={handleToggleAll}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-espresso/16 bg-white px-3 text-xs font-semibold text-espresso/80 transition hover:border-espresso/35 hover:text-espresso dark:border-white/16 dark:bg-[#1c1612] dark:text-[#f5efe6]/85 dark:hover:border-white/30 dark:hover:text-[#f5efe6] touch-manipulation"
              >
                {allVisibleOpen ? (
                  <>
                    <ChevronsDownUp className="size-3.5 text-caramel dark:text-amber-400" />
                    Collapse all
                  </>
                ) : (
                  <>
                    <ChevronsUpDown className="size-3.5 text-caramel dark:text-amber-400" />
                    Expand all
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Strip */}
        <div
          role="tablist"
          aria-label="Filter questions by topic"
          className="no-scrollbar -mx-4 flex flex-nowrap gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
        >
          {filterTabs.map((category) => {
            const active = activeCategory === category;
            const count = categoryCounts.get(category) ?? 0;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectCategory(category)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition touch-manipulation ${
                  active
                    ? "border-espresso bg-espresso text-cream dark:border-amber-400 dark:bg-amber-400 dark:text-[#14100d]"
                    : "border-espresso/14 bg-white text-espresso/75 hover:border-espresso/30 hover:text-espresso dark:border-white/14 dark:bg-[#1c1612] dark:text-[#b8a998] dark:hover:border-white/30 dark:hover:text-[#f5efe6]"
                }`}
              >
                <span>{category}</span>
                <span
                  className={`font-mono text-[10px] ${
                    active ? "text-cream/75 dark:text-[#14100d]/75" : "text-espresso/45 dark:text-[#b8a998]/70"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_270px] lg:items-start lg:gap-10">
        {/* Questions List */}
        <div className="min-w-0">
          {filtered.length > 0 ? (
            groupedSections ? (
              <div className="space-y-9">
                {groupedSections.map((group) => (
                  <div key={group.category} className="min-w-0">
                    <div className="mb-2.5 flex items-baseline justify-between gap-2 px-2 sm:px-3">
                      <h2 className="font-display text-lg font-bold tracking-[-0.015em] text-espresso dark:text-[#f5efe6]">
                        {group.category}
                      </h2>
                      <span className="font-mono text-[11px] text-espresso/50 dark:text-[#b8a998]/70">
                        {group.items.length}{" "}
                        {group.items.length === 1 ? "item" : "items"}
                      </span>
                    </div>
                    <FaqAccordion
                      items={group.items}
                      startIndex={group.startIndex}
                      showCategoryBadge={false}
                      showPermalink
                      openIds={openIds}
                      onToggleId={handleToggleItem}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <FaqAccordion
                items={filtered}
                showCategoryBadge={activeCategory === "All"}
                showPermalink
                highlightQuery={trimmedQuery}
                openIds={openIds}
                onToggleId={handleToggleItem}
              />
            )
          ) : (
            <div className="rounded-xl border border-espresso/15 bg-white p-8 text-center dark:border-white/14 dark:bg-[#1c1612]">
              <p className="font-display text-lg font-bold text-espresso dark:text-[#f5efe6]">
                No matching questions
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                Try another keyword like Wi-Fi, OpenStreetMap, outlets, or clear
                your current filter.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex h-9 items-center rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
              >
                Reset filters
              </button>
            </div>
          )}
        </div>

        {/* Sticky Reference & Contribute Rail */}
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24">
          <div className="rounded-xl border border-espresso/15 bg-[#f5efe6]/75 p-5 dark:border-white/14 dark:bg-[#191410]">
            <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
              Spot something outdated?
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
              Help keep neighborhood hours, socket counts, and Wi-Fi speeds
              accurate for fellow commuters.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Link
                href="/suggest"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
              >
                <Plus className="size-3.5 text-amber-300 dark:text-[#14100d]" aria-hidden="true" />
                Suggest a cafe or edit
              </Link>
              <Link
                href="/explore"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-4 text-xs font-semibold text-espresso transition hover:border-espresso/35 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
              >
                <Compass
                  className="size-3.5 text-caramel dark:text-amber-400"
                  aria-hidden="true"
                />
                Open live map
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-espresso/15 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612]">
            <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
              Reference pages
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
              Dive deeper into how KapeWhere scores study spots and handles
              location privacy.
            </p>
            <ul className="mt-3 space-y-2 border-t border-espresso/10 pt-3 text-xs dark:border-white/10">
              <li>
                <Link
                  href="/about"
                  className="flex items-center justify-between font-medium text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                >
                  <span>Work Score rubric</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </li>
              <li>
                <Link
                  href="/cookies"
                  className="flex items-center justify-between font-medium text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                >
                  <span>Cookies &amp; GPS privacy</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}
