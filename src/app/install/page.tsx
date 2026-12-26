import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, Maximize2, WifiOff, Zap } from "lucide-react";
import DitherBackground from "@/components/dither-background";
import { InstallGuide } from "@/components/install-guide";

export const metadata: Metadata = {
  title: "Install KapeWhere",
  description:
    "Step-by-step guide with sample screenshots to install KapeWhere on iPhone, iPad, Android, and desktop browsers for faster access and offline saved cafes.",
};

const BENEFITS = [
  {
    icon: Zap,
    title: "Instant one-tap launch",
    detail:
      "Opens straight from your home screen without hunting through browser tabs.",
  },
  {
    icon: Maximize2,
    title: "Full-screen map view",
    detail:
      "More room for live cafe pins, operating hours, and Work Score notes with no URL bar clutter.",
  },
  {
    icon: WifiOff,
    title: "Saved cafes offline",
    detail:
      "Previously opened curated cafe pages stay cached so you can check tips on weak mobile data.",
  },
] as const;

const TROUBLESHOOTING = [
  {
    q: "Why don't I see 'Add to Home Screen' on my iPhone?",
    a: "Make sure you opened kapewhere.ph inside Safari, not inside Facebook, Instagram, Messenger, or Gmail's built-in browser. Tap the compass/Safari icon to switch to Safari first.",
  },
  {
    q: "Is installing KapeWhere safe — does it take much storage?",
    a: "Yes. It installs as a lightweight Progressive Web App (PWA) directly through your browser — no app store account needed and only a few megabytes of cached pages.",
  },
  {
    q: "How do I uninstall it later?",
    a: "Long-press the KapeWhere icon on your phone (or open the ⋮ menu inside the desktop window) and choose Remove / Uninstall, just like any regular app.",
  },
] as const;

export default function InstallPage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-espresso/15 bg-[#f6f1e8]/80 dark:border-white/12 dark:bg-[#191410]/85">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-8 sm:pb-12 sm:pt-12">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-bold leading-[1.06] tracking-[-0.025em] text-espresso dark:text-[#f5efe6] sm:text-5xl">
              Install KapeWhere on your device
            </h1>
            <p className="mt-3 max-w-[56ch] text-sm leading-6 text-espresso/75 dark:text-[#b8a998] sm:text-base sm:leading-7">
              Add KapeWhere to your home screen or desktop in under 30 seconds —
              no App Store or Play Store download needed. Follow the sample
              screenshots for your device below.
            </p>
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            {BENEFITS.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <div
                  key={benefit.title}
                  className="rounded-xl border border-espresso/12 bg-white/85 p-4 dark:border-white/12 dark:bg-[#1c1612]/90"
                >
                  <span className="grid size-8 place-items-center rounded-lg bg-amber-100/80 text-caramel-ink dark:bg-amber-400/15 dark:text-amber-400">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <h2 className="mt-2.5 font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                    {benefit.title}
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-espresso/65 dark:text-[#b8a998]">
                    {benefit.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
        <InstallGuide />

        <div className="mt-12 border-t border-espresso/12 pt-8 dark:border-white/12">
          <h2 className="font-display text-xl font-bold text-espresso dark:text-[#f5efe6] sm:text-2xl">
            Troubleshooting &amp; quick answers
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {TROUBLESHOOTING.map((item) => (
              <div
                key={item.q}
                className="rounded-xl border border-espresso/12 bg-white p-5 dark:border-white/12 dark:bg-[#1c1612]"
              >
                <h3 className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                  {item.q}
                </h3>
                <p className="mt-2 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-espresso/14 bg-[#f4efe6] p-6 dark:border-white/14 dark:bg-[#191410]">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-caramel-ink shadow-xs dark:bg-[#251d17] dark:text-amber-400">
              <Compass className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
                All set? Open the live map
              </h2>
              <p className="mt-0.5 text-xs text-espresso/70 dark:text-[#b8a998]">
                Check cafes open right now and local weather around your spot.
              </p>
            </div>
          </div>
          <Link
            href="/explore"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
          >
            Explore map
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}
