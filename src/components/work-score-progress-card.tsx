"use client";

import Link from "next/link";
import { ArrowUpRight, Check, Clock3, Plus } from "lucide-react";
import {
  WORK_SCORE_TOTAL_FIELDS,
  type FieldNoteStatus,
  type WorkScoreFieldKey,
} from "@/lib/work-score-notes";

interface WorkScoreProgressCardProps {
  fields: readonly FieldNoteStatus[];
  completedCount: number;
  hasPendingSubmission: boolean;
  onOpenDrawer: (focusField?: WorkScoreFieldKey) => void;
  className?: string;
}

export function WorkScoreProgressCard({
  fields,
  completedCount,
  hasPendingSubmission,
  onOpenDrawer,
  className = "",
}: WorkScoreProgressCardProps) {
  const total = WORK_SCORE_TOTAL_FIELDS;
  const percent = Math.min(100, Math.round((completedCount / total) * 100));
  const missingFields = fields.filter((f) => !f.known);
  const completedFields = fields.filter((f) => f.known);
  const allFilled = completedCount >= total;

  return (
    <div
      className={`rounded-xl border border-espresso/14 bg-[#f4efe6] p-5 dark:border-white/14 dark:bg-[#191410] ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
            Work Score progress
          </h2>
          <p className="mt-1 text-xs leading-5 text-espresso/75 dark:text-[#b8a998]">
            {allFilled
              ? `${completedCount} of ${total} field notes added — Ready for Work Score review`
              : `${completedCount} of ${total} field notes added — Help unlock the Work Score`}
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center rounded-full bg-white/90 px-2.5 py-0.5 font-mono text-[11px] font-bold text-espresso ring-1 ring-espresso/10 dark:bg-[#251d17] dark:text-[#f5efe6] dark:ring-white/12">
          {completedCount}/{total}
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuenow={completedCount}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label={`${completedCount} of ${total} Work Score field notes added`}
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-espresso/10 dark:bg-white/10"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${
            allFilled
              ? "bg-emerald-600 dark:bg-emerald-400"
              : "bg-caramel dark:bg-amber-400"
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>

      {hasPendingSubmission && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/80 px-3 py-2 text-[11px] font-medium text-emerald-950 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-200">
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
            Submitted for review
          </span>
          <Link
            href="/me"
            className="inline-flex items-center gap-0.5 font-semibold underline decoration-emerald-700/40 underline-offset-2 hover:text-emerald-800 dark:hover:text-emerald-100"
          >
            My Account
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
      )}

      {missingFields.length > 0 && (
        <div className="mt-3.5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-espresso/55 dark:text-[#b8a998]/80">
            Missing notes · tap to add
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {missingFields.map((field) => (
              <button
                key={field.key}
                type="button"
                onClick={() => onOpenDrawer(field.key)}
                className="inline-flex min-h-8 items-center gap-1 rounded-md border border-dashed border-espresso/24 bg-white/90 px-2.5 py-1 text-[11px] font-medium text-espresso/85 transition hover:border-caramel/55 hover:bg-white hover:text-caramel-ink active:scale-[0.98] dark:border-white/18 dark:bg-[#251d17] dark:text-[#f5efe6]/90 dark:hover:border-amber-400/50 dark:hover:text-amber-400 touch-manipulation"
              >
                <Plus
                  className="size-3 text-caramel dark:text-amber-400"
                  aria-hidden="true"
                />
                {field.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {completedFields.length > 0 && (
        <div className="mt-3">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-espresso/55 dark:text-[#b8a998]/80">
            Added so far
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {completedFields.map((field) => (
              <button
                key={field.key}
                type="button"
                onClick={() => onOpenDrawer(field.key)}
                title={field.displayValue}
                className="inline-flex min-h-7 items-center gap-1 rounded-md border border-emerald-700/20 bg-emerald-50/75 px-2 py-0.5 text-[11px] font-semibold text-emerald-900 transition hover:border-emerald-700/40 dark:border-emerald-500/25 dark:bg-emerald-950/45 dark:text-emerald-300 touch-manipulation"
              >
                <Check className="size-3 shrink-0" aria-hidden="true" />
                <span>{field.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => onOpenDrawer(missingFields[0]?.key ?? "wifi")}
        className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition active:scale-[0.99] hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300 touch-manipulation"
      >
        <Plus className="size-3.5" aria-hidden="true" />
        {hasPendingSubmission
          ? "View submitted notes"
          : completedCount > 0
            ? "Add remaining notes"
            : "Add field notes"}
      </button>
    </div>
  );
}

