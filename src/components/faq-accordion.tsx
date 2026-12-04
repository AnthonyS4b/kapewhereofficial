"use client";

import Link from "next/link";
import { useState, type KeyboardEvent } from "react";
import { ArrowRight, Check, Link2, Plus } from "lucide-react";
import type { FaqItem } from "@/data/faq-items";

interface FaqAccordionProps {
  items: readonly FaqItem[];
  showCategoryBadge?: boolean;
  showPermalink?: boolean;
  singleExpand?: boolean;
  startIndex?: number;
  highlightQuery?: string;
  defaultOpenIds?: string[];
  openIds?: string[];
  onToggleId?: (id: string) => void;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlighted(text: string, query?: string) {
  const needle = query?.trim();
  if (!needle || needle.length < 2) return text;

  const pattern = new RegExp(`(${escapeRegExp(needle)})`, "gi");
  const parts = text.split(pattern);
  if (parts.length === 1) return text;

  const lowerNeedle = needle.toLowerCase();
  return parts.map((part, idx) =>
    part.toLowerCase() === lowerNeedle ? (
      <mark
        key={`${idx}-${part}`}
        className="rounded-xs bg-amber-200/70 px-0.5 font-medium text-espresso"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export default function FaqAccordion({
  items,
  showCategoryBadge = true,
  showPermalink = false,
  singleExpand = false,
  startIndex = 1,
  highlightQuery,
  defaultOpenIds = [],
  openIds: controlledOpenIds,
  onToggleId,
}: FaqAccordionProps) {
  const [uncontrolledOpenIds, setUncontrolledOpenIds] =
    useState<string[]>(defaultOpenIds);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const openIds = controlledOpenIds ?? uncontrolledOpenIds;

  function toggle(id: string) {
    if (onToggleId) {
      onToggleId(id);
      return;
    }
    setUncontrolledOpenIds((prev) => {
      const exists = prev.includes(id);
      if (singleExpand) {
        return exists ? [] : [id];
      }
      return exists ? prev.filter((item) => item !== id) : [...prev, id];
    });
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const key = event.key;
    if (
      key !== "ArrowDown" &&
      key !== "ArrowUp" &&
      key !== "Home" &&
      key !== "End"
    ) {
      return;
    }

    const container = event.currentTarget.closest("[data-faq-list]");
    if (!container) return;
    const triggers = Array.from(
      container.querySelectorAll<HTMLButtonElement>("[data-faq-trigger]"),
    );
    const currentIdx = triggers.indexOf(event.currentTarget);
    if (currentIdx === -1 || triggers.length === 0) return;

    event.preventDefault();
    let nextIdx = currentIdx;
    if (key === "ArrowDown") {
      nextIdx = (currentIdx + 1) % triggers.length;
    } else if (key === "ArrowUp") {
      nextIdx = (currentIdx - 1 + triggers.length) % triggers.length;
    } else if (key === "Home") {
      nextIdx = 0;
    } else if (key === "End") {
      nextIdx = triggers.length - 1;
    }
    triggers[nextIdx]?.focus();
  }

  async function copyPermalink(id: string) {
    try {
      const url = `${window.location.origin}/faq#${id}`;
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.history.replaceState(null, "", `#${id}`);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      window.location.hash = id;
    }
  }

  return (
    <div
      data-faq-list
      className="divide-y divide-espresso/12 border-y border-espresso/15 dark:divide-white/12 dark:border-white/15"
    >
      {items.map((item, idx) => {
        const isOpen = openIds.includes(item.id);
        const panelId = `faq-panel-${item.id}`;
        const buttonId = `faq-trigger-${item.id}`;
        const copied = copiedId === item.id;
        const numberLabel = String(startIndex + idx).padStart(2, "0");

        return (
          <div
            key={item.id}
            id={item.id}
            className={`scroll-mt-24 transition-colors duration-200 ${
              isOpen ? "bg-white/60 dark:bg-[#1c1612]" : "hover:bg-white/35 dark:hover:bg-white/5"
            }`}
          >
            <h3>
              <button
                id={buttonId}
                type="button"
                data-faq-trigger
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
                onKeyDown={handleTriggerKeyDown}
                className="group relative flex w-full items-start justify-between gap-4 px-2 py-4 text-left touch-manipulation sm:px-3 sm:py-4.5"
              >
                <span
                  aria-hidden="true"
                  className={`absolute bottom-3 left-0 top-3 w-0.5 rounded-full transition-opacity duration-200 ${
                    isOpen ? "bg-caramel opacity-100" : "opacity-0"
                  }`}
                />

                <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 shrink-0 font-mono text-xs font-medium tabular-nums transition-colors ${
                      isOpen
                        ? "text-caramel-ink dark:text-amber-400"
                        : "text-espresso/40 group-hover:text-espresso/65 dark:text-[#b8a998]/60 dark:group-hover:text-[#b8a998]"
                    }`}
                  >
                    {numberLabel}
                  </span>

                  <div className="min-w-0 flex-1">
                    {showCategoryBadge && (
                      <span className="mb-1 block font-mono text-[11px] font-medium text-caramel-ink dark:text-amber-400">
                        {item.category}
                      </span>
                    )}
                    <span className="block font-display text-[15px] font-bold leading-snug text-espresso dark:text-[#f5efe6] sm:text-base">
                      {renderHighlighted(item.question, highlightQuery)}
                    </span>
                  </div>
                </div>

                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full transition-colors ${
                    isOpen
                      ? "bg-espresso text-cream dark:bg-amber-400 dark:text-[#14100d]"
                      : "text-espresso/55 group-hover:bg-espresso/8 group-hover:text-espresso dark:text-[#b8a998] dark:group-hover:bg-white/10 dark:group-hover:text-[#f5efe6]"
                  }`}
                >
                  <Plus
                    className={`size-4 transition-transform duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
                      isOpen ? "rotate-45" : "rotate-0"
                    }`}
                  />
                </span>
              </button>
            </h3>

            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              aria-hidden={!isOpen}
              data-open={isOpen ? "true" : "false"}
              className={`kw-faq-panel ${
                isOpen
                  ? "grid-rows-[1fr] opacity-100"
                  : "pointer-events-none grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="kw-faq-panel-inner min-h-0 overflow-hidden">
                <div className="kw-faq-answer pb-5 pl-9 pr-3 pt-0.5 sm:pl-11 sm:pr-4">
                  <p className="max-w-[64ch] text-sm leading-6 text-espresso/80 dark:text-[#b8a998]">
                    {renderHighlighted(item.answer, highlightQuery)}
                  </p>

                  {(item.actionHref || showPermalink) && (
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
                      {item.actionHref && item.actionLabel ? (
                        <Link
                          href={item.actionHref}
                          tabIndex={isOpen ? undefined : -1}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-caramel-ink transition hover:text-espresso dark:text-amber-400 dark:hover:text-amber-300"
                        >
                          {item.actionLabel}
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span />
                      )}

                      {showPermalink && (
                        <button
                          type="button"
                          tabIndex={isOpen ? undefined : -1}
                          onClick={() => void copyPermalink(item.id)}
                          className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-espresso/55 transition hover:text-espresso touch-manipulation"
                        >
                          {copied ? (
                            <>
                              <Check
                                className="size-3 text-emerald-700"
                                aria-hidden="true"
                              />
                              Copied link
                            </>
                          ) : (
                            <>
                              <Link2 className="size-3" aria-hidden="true" />
                              Copy link
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
