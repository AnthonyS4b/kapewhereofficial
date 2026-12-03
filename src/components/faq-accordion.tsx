"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, ChevronDown, Link2 } from "lucide-react";
import type { FaqItem } from "@/data/faq-items";

interface FaqAccordionProps {
  items: readonly FaqItem[];
  showCategoryBadge?: boolean;
  showPermalink?: boolean;
  defaultOpenIds?: string[];
  openIds?: string[];
  onToggleId?: (id: string) => void;
}

export default function FaqAccordion({
  items,
  showCategoryBadge = true,
  showPermalink = false,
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
    setUncontrolledOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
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
    <div className="divide-y divide-espresso/12 overflow-hidden rounded-xl border border-espresso/15 bg-white">
      {items.map((item) => {
        const isOpen = openIds.includes(item.id);
        const panelId = `faq-panel-${item.id}`;
        const buttonId = `faq-trigger-${item.id}`;
        const copied = copiedId === item.id;

        return (
          <div key={item.id} id={item.id} className="scroll-mt-24">
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
                className={`flex w-full items-start justify-between gap-4 px-4 py-4 text-left transition touch-manipulation sm:px-5 sm:py-4.5 ${
                  isOpen ? "bg-[#faf7f2]/70" : "hover:bg-[#faf7f2]/45"
                }`}
              >
                <div className="min-w-0 flex-1">
                  {showCategoryBadge && (
                    <span className="mb-1.5 inline-block rounded-md border border-espresso/12 bg-[#faf7f2] px-2 py-0.5 font-mono text-[10px] font-medium text-caramel-ink">
                      {item.category}
                    </span>
                  )}
                  <span className="block font-display text-[15px] font-bold leading-snug text-espresso sm:text-base">
                    {item.question}
                  </span>
                </div>

                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border transition ${
                    isOpen
                      ? "border-espresso/20 bg-espresso text-cream"
                      : "border-espresso/12 bg-[#faf7f2] text-espresso/65"
                  }`}
                >
                  <ChevronDown
                    className={`size-4 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </span>
              </button>
            </h3>

            {isOpen && (
              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                className="border-t border-espresso/8 bg-[#faf7f2]/40 px-4 pb-4.5 pt-3.5 sm:px-5 sm:pb-5"
              >
                <p className="max-w-[66ch] text-sm leading-6 text-espresso/80">
                  {item.answer}
                </p>

                {(item.actionHref || showPermalink) && (
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 pt-1">
                    {item.actionHref && item.actionLabel ? (
                      <Link
                        href={item.actionHref}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-caramel-ink transition hover:text-espresso"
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
                        onClick={() => void copyPermalink(item.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-espresso/12 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-espresso/65 transition hover:border-espresso/30 hover:text-espresso touch-manipulation"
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
            )}
          </div>
        );
      })}
    </div>
  );
}
