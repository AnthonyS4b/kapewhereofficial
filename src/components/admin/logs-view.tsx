"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  ExternalLink,
  Flag,
  Loader2,
  ScrollText,
  Search,
  X,
} from "lucide-react";
import type { AdminReportItem, AuditLogEntry } from "@/lib/admin-data";

const REPORTS_PAGE_SIZE = 10;
const AUDIT_PAGE_SIZE = 15;

const REPORT_CATEGORY_LABELS: Record<string, string> = {
  incorrect_hours: "Incorrect hours",
  wrong_location: "Wrong location",
  wrong_specs: "Wrong specs",
  permanently_closed: "Permanently closed",
  duplicate: "Duplicate listing",
  other: "Other issue",
};

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });
}

function reportStatusClass(status: AdminReportItem["status"]): string {
  switch (status) {
    case "open":
      return "border-rose-200 bg-rose-50 text-rose-800";
    case "investigating":
      return "border-amber-200 bg-amber-50 text-amber-900";
    case "resolved":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "dismissed":
      return "border-stone-200 bg-stone-100 text-espresso/70";
  }
}

function actionBadgeClass(action: string): string {
  const lower = action.toLowerCase();
  if (
    lower.includes("delete") ||
    lower.includes("reject") ||
    lower.includes("suspend") ||
    lower.includes("dismiss")
  ) {
    return "border-rose-200 bg-rose-50 text-rose-800";
  }
  if (
    lower.includes("approve") ||
    lower.includes("create") ||
    lower.includes("reactivate") ||
    lower.includes("upload") ||
    lower.includes("resolve")
  ) {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }
  return "border-amber-200 bg-amber-50 text-amber-900";
}

function formatActionLabel(action: string): string {
  return action
    .replaceAll("_", " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

export default function AdminLogsView({
  initialReports,
  initialAuditLogs,
  schemaWarnings,
}: {
  initialReports: AdminReportItem[];
  initialAuditLogs: AuditLogEntry[];
  schemaWarnings: string[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"reports" | "audit">("reports");

  const [reports, setReports] = useState<AdminReportItem[]>(initialReports);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(initialAuditLogs);
  const [prevInitialReports, setPrevInitialReports] =
    useState<AdminReportItem[]>(initialReports);
  const [prevInitialAuditLogs, setPrevInitialAuditLogs] =
    useState<AuditLogEntry[]>(initialAuditLogs);
  if (prevInitialReports !== initialReports) {
    setPrevInitialReports(initialReports);
    setReports(initialReports);
  }
  if (prevInitialAuditLogs !== initialAuditLogs) {
    setPrevInitialAuditLogs(initialAuditLogs);
    setAuditLogs(initialAuditLogs);
  }

  // Reports filters
  const [reportSearch, setReportSearch] = useState("");
  const [reportStatus, setReportStatus] = useState<
    "all" | AdminReportItem["status"]
  >("all");
  const [reportCategory, setReportCategory] = useState<string>("all");
  const [reportPage, setReportPage] = useState(1);

  // Selected report drawer
  const [selectedReportKey, setSelectedReportKey] = useState<string | null>(
    null,
  );
  const [resolutionNote, setResolutionNote] = useState("");
  const [updatingAction, setUpdatingAction] = useState<
    AdminReportItem["status"] | null
  >(null);
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  // Audit log filters
  const [auditSearch, setAuditSearch] = useState("");
  const [auditEntity, setAuditEntity] = useState<string>("all");
  const [auditAction, setAuditAction] = useState<string>("all");
  const [auditPage, setAuditPage] = useState(1);
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);

  const openReportsCount = useMemo(
    () =>
      reports.filter(
        (r) => r.status === "open" || r.status === "investigating",
      ).length,
    [reports],
  );

  const selectedReport = useMemo(() => {
    if (!selectedReportKey) return null;
    return (
      reports.find((r) => `${r.source}:${r.id}` === selectedReportKey) ?? null
    );
  }, [reports, selectedReportKey]);

  useEffect(() => {
    if (!selectedReportKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedReportKey(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedReportKey]);

  const filteredReports = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    return reports.filter((r) => {
      if (reportStatus !== "all" && r.status !== reportStatus) return false;
      if (reportCategory !== "all" && r.category !== reportCategory) {
        return false;
      }
      if (!q) return true;
      return (
        r.cafeName.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.reporterName.toLowerCase().includes(q) ||
        (r.reporterEmail?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [reportCategory, reportSearch, reportStatus, reports]);

  const reportTotalPages = Math.max(
    1,
    Math.ceil(filteredReports.length / REPORTS_PAGE_SIZE),
  );
  const safeReportPage = Math.min(reportPage, reportTotalPages);
  const paginatedReports = filteredReports.slice(
    (safeReportPage - 1) * REPORTS_PAGE_SIZE,
    safeReportPage * REPORTS_PAGE_SIZE,
  );

  const auditEntities = useMemo(
    () => [...new Set(auditLogs.map((l) => l.entity))].sort(),
    [auditLogs],
  );

  const auditActions = useMemo(
    () => [...new Set(auditLogs.map((l) => l.action))].sort(),
    [auditLogs],
  );

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (auditEntity !== "all" && log.entity !== auditEntity) return false;
      if (auditAction !== "all" && log.action !== auditAction) return false;
      if (!q) return true;
      return (
        log.actorName.toLowerCase().includes(q) ||
        (log.actorEmail?.toLowerCase().includes(q) ?? false) ||
        log.action.toLowerCase().includes(q) ||
        log.entity.toLowerCase().includes(q) ||
        (log.entityId?.toLowerCase().includes(q) ?? false) ||
        JSON.stringify(log.before ?? {}).toLowerCase().includes(q) ||
        JSON.stringify(log.after ?? {}).toLowerCase().includes(q)
      );
    });
  }, [auditAction, auditEntity, auditLogs, auditSearch]);

  const auditTotalPages = Math.max(
    1,
    Math.ceil(filteredAudit.length / AUDIT_PAGE_SIZE),
  );
  const safeAuditPage = Math.min(auditPage, auditTotalPages);
  const paginatedAudit = filteredAudit.slice(
    (safeAuditPage - 1) * AUDIT_PAGE_SIZE,
    safeAuditPage * AUDIT_PAGE_SIZE,
  );

  async function refreshAll(): Promise<boolean> {
    try {
      const res = await fetch("/api/admin/reports", { cache: "no-store" });
      if (!res.ok) return false;
      const payload = (await res.json()) as {
        reports?: AdminReportItem[];
        auditLogs?: AuditLogEntry[];
      };
      if (!Array.isArray(payload.reports) || !Array.isArray(payload.auditLogs)) {
        return false;
      }
      setReports(payload.reports);
      setAuditLogs(payload.auditLogs);
      router.refresh();
      return true;
    } catch {
      return false;
    }
  }

  function openReport(report: AdminReportItem) {
    setSelectedReportKey(`${report.source}:${report.id}`);
    setResolutionNote(report.resolutionNote ?? "");
    setFeedback(null);
  }

  async function handleUpdateReport(
    report: AdminReportItem,
    status: AdminReportItem["status"],
  ) {
    setUpdatingAction(status);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/reports/${report.id}?source=${encodeURIComponent(report.source)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status,
            resolutionNote: resolutionNote.trim(),
          }),
        },
      );
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok) {
        throw new Error(payload?.error || "Could not update report status.");
      }

      const refreshed = await refreshAll();
      setFeedback({
        tone: refreshed ? "ok" : "error",
        text: refreshed
          ? `Report marked as ${status}.`
          : "Report status saved, but refreshing the table failed. Click Refresh to sync.",
      });
    } catch (err) {
      setFeedback({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not update report status.",
      });
    } finally {
      setUpdatingAction(null);
    }
  }

  return (
    <div className="space-y-5">
      {schemaWarnings.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
          <div className="space-y-1">
            <p className="font-semibold">Database migration recommended</p>
            <ul className="list-disc space-y-0.5 pl-4 text-amber-900">
              {schemaWarnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Primary Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Reports and logs sections"
          className="inline-flex rounded-xl border border-espresso/12 bg-white p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "reports"}
            onClick={() => setTab("reports")}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === "reports"
                ? "bg-espresso text-white"
                : "text-espresso/70 hover:text-espresso"
            }`}
          >
            <Flag className="size-3.5" />
            Listing reports
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                tab === "reports"
                  ? "bg-white/20 text-white"
                  : openReportsCount > 0
                    ? "bg-rose-100 text-rose-800"
                    : "bg-espresso/10 text-espresso/65"
              }`}
            >
              {openReportsCount} open
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "audit"}
            onClick={() => setTab("audit")}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === "audit"
                ? "bg-espresso text-white"
                : "text-espresso/70 hover:text-espresso"
            }`}
          >
            <ScrollText className="size-3.5" />
            Admin activity log
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                tab === "audit"
                  ? "bg-white/20 text-white"
                  : "bg-espresso/10 text-espresso/65"
              }`}
            >
              {auditLogs.length}
            </span>
          </button>
        </div>

        {tab === "audit" && (
          <a
            href="/api/admin/analytics/export?dataset=audit"
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-3 py-1.5 text-xs font-semibold text-espresso transition hover:bg-espresso/5"
          >
            <Download className="size-3.5" />
            Export audit CSV
          </a>
        )}
      </div>

      {/* TAB 1: LISTING REPORTS */}
      {tab === "reports" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-espresso/12 bg-white p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-espresso/45" />
                <input
                  type="search"
                  value={reportSearch}
                  onChange={(e) => {
                    setReportSearch(e.target.value);
                    setReportPage(1);
                  }}
                  placeholder="Search café, issue, or reporter..."
                  aria-label="Search listing reports"
                  className="w-60 max-w-full rounded-lg border border-espresso/15 bg-[#faf7f2] py-1.5 pr-3 pl-8 text-xs text-espresso placeholder:text-espresso/45 focus:border-caramel focus:bg-white focus:outline-none"
                />
              </div>

              <div className="inline-flex flex-wrap rounded-lg border border-espresso/12 bg-[#faf7f2] p-0.5">
                {(
                  [
                    "all",
                    "open",
                    "investigating",
                    "resolved",
                    "dismissed",
                  ] as const
                ).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setReportStatus(st);
                      setReportPage(1);
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition ${
                      reportStatus === st
                        ? "bg-espresso text-white"
                        : "text-espresso/70 hover:text-espresso"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter report category"
                value={reportCategory}
                onChange={(e) => {
                  setReportCategory(e.target.value);
                  setReportPage(1);
                }}
                className="rounded-lg border border-espresso/15 bg-white px-2.5 py-1.5 text-xs font-medium text-espresso focus:border-caramel focus:outline-none"
              >
                <option value="all">All categories</option>
                {Object.entries(REPORT_CATEGORY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <p className="text-xs text-espresso/55">
              {filteredReports.length} report
              {filteredReports.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-espresso/12 bg-white">
            {paginatedReports.length === 0 ? (
              <div className="p-10 text-center text-xs text-espresso/60">
                {reports.length === 0
                  ? "No inaccurate-listing or closure reports have been filed yet."
                  : "No reports match your active filters."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-espresso/10 bg-[#faf7f2] text-[11px] font-semibold uppercase tracking-wide text-espresso/55">
                      <th className="px-4 py-3">Café &amp; issue</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Reporter</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Submitted</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-espresso/8">
                    {paginatedReports.map((report) => (
                      <tr
                        key={`${report.source}:${report.id}`}
                        onClick={() => openReport(report)}
                        className="cursor-pointer transition hover:bg-[#faf7f2]/80"
                      >
                        <td className="max-w-sm px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate font-semibold text-espresso">
                              {report.cafeName}
                            </p>
                            <span className="shrink-0 rounded bg-espresso/8 px-1.5 py-0.5 text-[10px] font-medium text-espresso/65">
                              {report.source === "cafe_report"
                                ? "Report"
                                : "Suggestion"}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-espresso/65">
                            {report.description}
                          </p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-espresso/80">
                          {REPORT_CATEGORY_LABELS[report.category] ??
                            report.category}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-espresso">
                            {report.reporterName}
                          </p>
                          {report.reporterEmail && (
                            <p className="text-[11px] text-espresso/50">
                              {report.reporterEmail}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${reportStatusClass(report.status)}`}
                          >
                            {report.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[11px] text-espresso/60">
                          {formatDateTime(report.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openReport(report);
                            }}
                            className="rounded-lg border border-espresso/15 bg-white px-2.5 py-1 text-xs font-semibold text-espresso hover:bg-espresso/5"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {reportTotalPages > 1 && (
              <div className="flex items-center justify-between border-t border-espresso/10 px-4 py-3 text-xs">
                <span className="text-espresso/60">
                  Page {safeReportPage} of {reportTotalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeReportPage <= 1}
                    onClick={() => setReportPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-espresso/15 px-2.5 py-1 font-semibold text-espresso disabled:opacity-40"
                  >
                    <ChevronLeft className="size-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={safeReportPage >= reportTotalPages}
                    onClick={() =>
                      setReportPage((p) => Math.min(reportTotalPages, p + 1))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-espresso/15 px-2.5 py-1 font-semibold text-espresso disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="size-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ADMIN AUDIT LOG */}
      {tab === "audit" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-espresso/12 bg-white p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-espresso/45" />
                <input
                  type="search"
                  value={auditSearch}
                  onChange={(e) => {
                    setAuditSearch(e.target.value);
                    setAuditPage(1);
                  }}
                  placeholder="Search actor, action, entity ID..."
                  aria-label="Search activity logs"
                  className="w-60 max-w-full rounded-lg border border-espresso/15 bg-[#faf7f2] py-1.5 pr-3 pl-8 text-xs text-espresso placeholder:text-espresso/45 focus:border-caramel focus:bg-white focus:outline-none"
                />
              </div>

              <select
                aria-label="Filter by entity"
                value={auditEntity}
                onChange={(e) => {
                  setAuditEntity(e.target.value);
                  setAuditPage(1);
                }}
                className="rounded-lg border border-espresso/15 bg-white px-2.5 py-1.5 text-xs font-medium text-espresso focus:border-caramel focus:outline-none"
              >
                <option value="all">All entities</option>
                {auditEntities.map((entity) => (
                  <option key={entity} value={entity}>
                    {entity}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by action"
                value={auditAction}
                onChange={(e) => {
                  setAuditAction(e.target.value);
                  setAuditPage(1);
                }}
                className="rounded-lg border border-espresso/15 bg-white px-2.5 py-1.5 text-xs font-medium text-espresso focus:border-caramel focus:outline-none"
              >
                <option value="all">All actions</option>
                {auditActions.map((act) => (
                  <option key={act} value={act}>
                    {formatActionLabel(act)}
                  </option>
                ))}
              </select>
            </div>

            <p className="text-xs text-espresso/55">
              Showing {filteredAudit.length.toLocaleString()} entries
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-espresso/12 bg-white">
            {paginatedAudit.length === 0 ? (
              <div className="p-10 text-center text-xs text-espresso/60">
                {auditLogs.length === 0
                  ? "No administrative actions have been logged yet. Approvals, edits, deletions, and suspensions are recorded here automatically."
                  : "No activity log entries match your filters."}
              </div>
            ) : (
              <div className="divide-y divide-espresso/8">
                {paginatedAudit.map((entry) => {
                  const isExpanded = expandedAuditId === entry.id;
                  const hasDiff = Boolean(entry.before || entry.after);
                  return (
                    <div key={entry.id} className="px-4 py-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${actionBadgeClass(entry.action)}`}
                          >
                            {formatActionLabel(entry.action)}
                          </span>
                          <span className="rounded bg-espresso/8 px-1.5 py-0.5 font-mono text-[11px] text-espresso/80">
                            {entry.entity}
                          </span>
                          {entry.entityId && (
                            <span className="font-mono text-[11px] text-espresso/50">
                              #{entry.entityId.slice(0, 8)}
                            </span>
                          )}
                          <span className="text-espresso/75">
                            by{" "}
                            <strong className="font-semibold text-espresso">
                              {entry.actorName}
                            </strong>
                            {entry.actorEmail && (
                              <span className="text-espresso/50">
                                {" "}
                                ({entry.actorEmail})
                              </span>
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-mono text-[11px] text-espresso/55">
                            {formatDateTime(entry.createdAt)}
                          </span>
                          {hasDiff && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAuditId(
                                  isExpanded ? null : entry.id,
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-espresso/15 px-2 py-1 text-[11px] font-semibold text-espresso/80 hover:bg-espresso/5 hover:text-espresso"
                            >
                              Details
                              {isExpanded ? (
                                <ChevronUp className="size-3" />
                              ) : (
                                <ChevronDown className="size-3" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {isExpanded && hasDiff && (
                        <div className="mt-3 grid gap-3 rounded-lg border border-espresso/10 bg-[#faf7f2] p-3 md:grid-cols-2">
                          <div>
                            <p className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-espresso/55">
                              Before
                            </p>
                            <pre className="max-h-56 overflow-auto rounded-md bg-white p-2.5 font-mono text-[11px] text-espresso/80">
                              {entry.before
                                ? JSON.stringify(entry.before, null, 2)
                                : "null"}
                            </pre>
                          </div>
                          <div>
                            <p className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-espresso/55">
                              After
                            </p>
                            <pre className="max-h-56 overflow-auto rounded-md bg-white p-2.5 font-mono text-[11px] text-espresso/80">
                              {entry.after
                                ? JSON.stringify(entry.after, null, 2)
                                : "null"}
                            </pre>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {auditTotalPages > 1 && (
              <div className="flex items-center justify-between border-t border-espresso/10 px-4 py-3 text-xs">
                <span className="text-espresso/60">
                  Page {safeAuditPage} of {auditTotalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeAuditPage <= 1}
                    onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-espresso/15 px-2.5 py-1 font-semibold text-espresso disabled:opacity-40"
                  >
                    <ChevronLeft className="size-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={safeAuditPage >= auditTotalPages}
                    onClick={() =>
                      setAuditPage((p) => Math.min(auditTotalPages, p + 1))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-espresso/15 px-2.5 py-1 font-semibold text-espresso disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="size-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Report Review Drawer */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-espresso/35 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Review report for ${selectedReport.cafeName}`}
          onClick={() => setSelectedReportKey(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col bg-[#faf7f2] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-espresso/12 bg-white px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-display text-lg font-bold text-espresso">
                    {selectedReport.cafeName}
                  </h2>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${reportStatusClass(selectedReport.status)}`}
                  >
                    {selectedReport.status}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-espresso/60">
                  {REPORT_CATEGORY_LABELS[selectedReport.category] ??
                    selectedReport.category}{" "}
                  · Reported {formatDateTime(selectedReport.createdAt)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close report drawer"
                onClick={() => setSelectedReportKey(null)}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-espresso/60 hover:bg-espresso/5 hover:text-espresso"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {feedback && (
                <div
                  role="status"
                  className={`rounded-xl border px-3.5 py-2.5 font-medium ${
                    feedback.tone === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="rounded-xl border border-espresso/12 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-espresso/50">
                  Reported issue
                </p>
                <p className="mt-2 whitespace-pre-wrap leading-relaxed text-espresso">
                  {selectedReport.description}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-espresso/10 pt-3">
                  {selectedReport.source === "suggestion_report" && (
                    <Link
                      href="/admin/suggestions"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 font-semibold text-amber-950 hover:bg-amber-100"
                    >
                      Open in Suggestions
                    </Link>
                  )}
                  {selectedReport.cafeId && (
                    <Link
                      href={`/admin/cafes?edit=${encodeURIComponent(selectedReport.cafeId)}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-espresso px-3 py-1.5 font-semibold text-white hover:bg-espresso/90"
                    >
                      Edit café listing
                    </Link>
                  )}
                  {selectedReport.cafeSlug && (
                    <Link
                      href={`/cafes/${selectedReport.cafeSlug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-3 py-1.5 font-semibold text-espresso hover:bg-espresso/5"
                    >
                      View live page
                      <ExternalLink className="size-3.5" />
                    </Link>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-espresso/12 bg-white p-4">
                <dl className="grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-espresso/50">Reporter</dt>
                    <dd className="mt-0.5 font-semibold text-espresso">
                      {selectedReport.reporterName}
                    </dd>
                    {selectedReport.reporterEmail && (
                      <dd className="text-[11px] text-espresso/55">
                        {selectedReport.reporterEmail}
                      </dd>
                    )}
                  </div>
                  <div>
                    <dt className="text-espresso/50">Source</dt>
                    <dd className="mt-0.5 font-semibold text-espresso">
                      {selectedReport.source === "cafe_report"
                        ? "Structured report"
                        : "Edit / closure suggestion"}
                    </dd>
                  </div>
                  {selectedReport.resolverName && (
                    <div className="col-span-2 border-t border-espresso/8 pt-2">
                      <dt className="text-espresso/50">Last updated by</dt>
                      <dd className="mt-0.5 font-medium text-espresso">
                        {selectedReport.resolverName}
                        {selectedReport.resolvedAt &&
                          ` on ${formatDateTime(selectedReport.resolvedAt)}`}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              <div className="rounded-xl border border-espresso/12 bg-white p-4">
                <label className="block">
                  <span className="font-semibold text-espresso">
                    Resolution note
                  </span>
                  <textarea
                    rows={3}
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    placeholder="Document what was verified or fixed (logged in audit trail)..."
                    maxLength={600}
                    className="mt-1.5 w-full rounded-lg border border-espresso/15 bg-[#faf7f2] px-3 py-2 text-xs text-espresso placeholder:text-espresso/45 focus:border-caramel focus:bg-white focus:outline-none"
                  />
                </label>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={updatingAction !== null}
                    onClick={() =>
                      handleUpdateReport(selectedReport, "resolved")
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {updatingAction === "resolved" && (
                      <Loader2 className="size-3.5 animate-spin" />
                    )}
                    Mark resolved
                  </button>
                  <button
                    type="button"
                    disabled={updatingAction !== null}
                    onClick={() =>
                      handleUpdateReport(selectedReport, "investigating")
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                  >
                    {updatingAction === "investigating" && (
                      <Loader2 className="size-3.5 animate-spin" />
                    )}
                    Investigating
                  </button>
                  <button
                    type="button"
                    disabled={updatingAction !== null}
                    onClick={() =>
                      handleUpdateReport(selectedReport, "dismissed")
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-espresso/15 bg-white px-3 py-2 font-semibold text-espresso/80 hover:bg-espresso/5 disabled:opacity-50"
                  >
                    {updatingAction === "dismissed" && (
                      <Loader2 className="size-3.5 animate-spin" />
                    )}
                    Dismiss report
                  </button>
                  <button
                    type="button"
                    disabled={updatingAction !== null}
                    onClick={() => handleUpdateReport(selectedReport, "open")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                  >
                    {updatingAction === "open" && (
                      <Loader2 className="size-3.5 animate-spin" />
                    )}
                    Reopen
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
