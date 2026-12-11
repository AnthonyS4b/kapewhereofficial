import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import DitherBackground from "@/components/dither-background";

export interface LegalSummaryPoint {
  title: string;
  detail: string;
}

export interface LegalSectionItem {
  id: string;
  heading: string;
  content: ReactNode;
}

interface LegalDocumentLayoutProps {
  activePath: "/privacy" | "/terms" | "/disclaimer";
  title: string;
  subtitle: string;
  effectiveDate: string;
  badgeText?: string;
  summaryPoints: readonly LegalSummaryPoint[];
  sections: readonly LegalSectionItem[];
}

const RELATED_DOCS = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/disclaimer", label: "Disclaimer" },
  { href: "/cookies", label: "Cookie Policy" },
  { href: "/faq", label: "FAQ" },
] as const;

export default function LegalDocumentLayout({
  activePath,
  title,
  subtitle,
  effectiveDate,
  badgeText = "Philippines (RA 10173 aligned)",
  summaryPoints,
  sections,
}: LegalDocumentLayoutProps) {
  return (
    <article>
      {/* Editorial Document Header */}
      <header className="relative overflow-hidden border-b border-espresso/15 bg-[#f6f1e8]/80 dark:border-white/12 dark:bg-[#191410]/85">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-8 sm:pb-11 sm:pt-12">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="rounded-md border border-espresso/15 bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-espresso/75 dark:border-white/14 dark:bg-[#1c1612] dark:text-[#f5efe6]/85">
              Effective {effectiveDate}
            </span>
            <span className="rounded-md border border-espresso/15 bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-caramel-ink dark:border-white/14 dark:bg-[#1c1612] dark:text-amber-400">
              {badgeText}
            </span>
          </div>

          <h1 className="mt-4 font-display text-3xl font-bold leading-[1.06] tracking-[-0.025em] text-espresso dark:text-[#f5efe6] sm:text-5xl">
            {title}
          </h1>
          <p className="mt-3 max-w-[60ch] text-sm leading-6 text-espresso/75 dark:text-[#b8a998] sm:text-base sm:leading-7">
            {subtitle}
          </p>

          {/* Plain-English Key Takeaways */}
          <dl className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
            {summaryPoints.map((point) => (
              <div
                key={point.title}
                className="min-w-0 rounded-xl border border-espresso/14 bg-white/90 p-4 dark:border-white/14 dark:bg-[#1c1612]"
              >
                <dt className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                  {point.title}
                </dt>
                <dd className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                  {point.detail}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      {/* Main Reading Spread */}
      <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-12">
          {/* Desktop Sticky TOC & Sibling Documents */}
          <aside className="hidden min-w-0 space-y-4 lg:sticky lg:top-24 lg:block">
            <nav
              aria-label="Document sections"
              className="rounded-xl border border-espresso/15 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612]"
            >
              <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                On this page
              </p>
              <ol className="mt-3 space-y-2 border-l border-espresso/15 pl-3.5 dark:border-white/14">
                {sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block py-0.5 text-xs leading-5 text-espresso/70 transition hover:text-caramel-ink dark:text-[#b8a998] dark:hover:text-amber-400"
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="rounded-xl border border-espresso/15 bg-[#f5efe6]/75 p-5 dark:border-white/14 dark:bg-[#191410]">
              <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                Related documents
              </p>
              <ul className="mt-2.5 space-y-1.5">
                {RELATED_DOCS.map((doc) => {
                  const active = doc.href === activePath;
                  return (
                    <li key={doc.href}>
                      <Link
                        href={doc.href}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                          active
                            ? "bg-espresso text-cream font-semibold dark:bg-amber-400 dark:text-[#14100d]"
                            : "font-medium text-espresso/75 hover:bg-white hover:text-espresso dark:text-[#b8a998] dark:hover:bg-[#251d17] dark:hover:text-[#f5efe6]"
                        }`}
                      >
                        <span>{doc.label}</span>
                        {!active && (
                          <ArrowUpRight className="size-3 text-espresso/45 dark:text-[#b8a998]/60" />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-4 border-t border-espresso/12 pt-3 text-[11px] leading-4 text-espresso/65 dark:border-white/12 dark:text-[#b8a998]">
                Questions or data requests:{" "}
                <a
                  href="mailto:contact@kapewhere.ph"
                  className="font-semibold text-caramel-ink hover:underline dark:text-amber-400"
                >
                  contact@kapewhere.ph
                </a>
              </p>
            </div>
          </aside>

          {/* Main Legal Content */}
          <div className="min-w-0">
            <details className="mb-7 max-w-[66ch] rounded-xl border border-espresso/15 bg-white p-4 dark:border-white/14 dark:bg-[#1c1612] lg:hidden">
              <summary className="cursor-pointer font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                Sections ({sections.length}) &amp; related policies
              </summary>
              <ol className="mt-3 space-y-2 border-l border-espresso/15 pl-3.5 dark:border-white/14">
                {sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block py-0.5 text-xs leading-5 text-espresso/75 transition hover:text-caramel-ink dark:text-[#b8a998] dark:hover:text-amber-400"
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
              </ol>
              <div className="mt-3.5 flex flex-wrap gap-2 border-t border-espresso/10 pt-3 dark:border-white/10">
                {RELATED_DOCS.filter((doc) => doc.href !== activePath).map(
                  (doc) => (
                    <Link
                      key={doc.href}
                      href={doc.href}
                      className="rounded-lg border border-espresso/14 bg-[#faf7f2] px-2.5 py-1 text-xs font-medium text-espresso/80 dark:border-white/14 dark:bg-[#251d17] dark:text-[#f5efe6]"
                    >
                      {doc.label}
                    </Link>
                  ),
                )}
              </div>
            </details>

            <div className="max-w-[66ch] space-y-9">
              {sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-24 space-y-3 border-b border-espresso/10 pb-8 last:border-b-0 last:pb-0 dark:border-white/10"
                >
                  <h2 className="font-display text-xl font-bold leading-tight tracking-[-0.015em] text-espresso dark:text-[#f5efe6] sm:text-2xl">
                    {section.heading}
                  </h2>
                  <div className="space-y-3 text-sm leading-7 text-espresso/80 dark:text-[#b8a998] sm:text-[15px]">
                    {section.content}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
