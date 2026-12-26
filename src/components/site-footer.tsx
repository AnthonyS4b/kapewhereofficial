import Link from "next/link";
import BrandLogo from "@/components/brand-logo";
import { CookieSettingsTrigger } from "@/components/cookie-settings-trigger";
import DitherBackground from "@/components/dither-background";
import { PH_COFFEE_CORRIDORS } from "@/lib/areas";

const FOOTER_DISTRICTS = [
  "Makati CBD",
  "Dasmariñas",
  "Baguio City, Benguet",
  "Cebu IT Park",
  "Davao City",
]
  .map((name) => PH_COFFEE_CORRIDORS.find((area) => area.name === name))
  .filter((area) => area !== undefined);

export default function SiteFooter() {
  return (
    <footer className="relative mt-auto overflow-hidden border-t border-espresso/15 bg-[#f4efe6]/85 dark:border-white/12 dark:bg-[#191410]/95">
      <DitherBackground variant="subtle" />
      <div className="relative mx-auto max-w-6xl px-4 py-10 sm:py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_repeat(3,minmax(0,0.6fr))]">
          <div>
            <Link href="/" aria-label="KapeWhere home" className="inline-flex">
              <BrandLogo className="h-7 w-auto" />
            </Link>
            <p className="mt-3 max-w-[38ch] text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
              A Philippine coffee finder for checking live Philippine hours,
              commute tips, Wi-Fi speeds, and power outlets before you head
              out.
            </p>
          </div>

          <nav aria-label="Footer browse links">
            <h2 className="font-display text-xs font-bold text-espresso dark:text-[#f5efe6]">
              Browse
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-espresso/70 dark:text-[#b8a998]">
              <li>
                <Link href="/" className="transition hover:text-espresso">
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/explore"
                  className="transition hover:text-espresso"
                >
                  Explore map
                </Link>
              </li>
              <li>
                <Link
                  href="/explore?openNow=1"
                  className="transition hover:text-espresso"
                >
                  Open now
                </Link>
              </li>
              <li>
                <Link href="/cafes" className="transition hover:text-espresso">
                  All Cafés
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Footer coffee corridors">
            <h2 className="font-display text-xs font-bold text-espresso dark:text-[#f5efe6]">
              Districts
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-espresso/70 dark:text-[#b8a998]">
              {FOOTER_DISTRICTS.map((area) => (
                <li key={area.name}>
                  <Link
                    href={`/explore?preset=${encodeURIComponent(area.name)}`}
                    className="transition hover:text-espresso"
                  >
                    {area.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Footer community and info">
            <h2 className="font-display text-xs font-bold text-espresso dark:text-[#f5efe6]">
              Community
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-espresso/70 dark:text-[#b8a998]">
              <li>
                <Link
                  href="/suggest"
                  className="transition hover:text-espresso"
                >
                  Suggest a cafe
                </Link>
              </li>
              <li>
                <Link href="/me" className="transition hover:text-espresso">
                  My Account
                </Link>
              </li>
              <li>
                <Link href="/blog" className="transition hover:text-espresso">
                  Blog &amp; Field Notes
                </Link>
              </li>
              <li>
                <Link href="/about" className="transition hover:text-espresso">
                  About &amp; Work Score
                </Link>
              </li>
              <li>
                <Link href="/faq" className="transition hover:text-espresso">
                  FAQ
                </Link>
              </li>
              <li>
                <Link href="/install" className="transition hover:text-espresso">
                  Install app guide
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="transition hover:text-espresso">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="transition hover:text-espresso">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link
                  href="/disclaimer"
                  className="transition hover:text-espresso"
                >
                  Disclaimer
                </Link>
              </li>
              <li>
                <Link href="/cookies" className="transition hover:text-espresso">
                  Cookies &amp; privacy
                </Link>
              </li>
              <li>
                <CookieSettingsTrigger className="cursor-pointer transition hover:text-espresso" />
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-espresso/12 pt-5 text-[11px] text-espresso/60 dark:border-white/10 dark:text-[#b8a998]/85 sm:flex-row sm:items-center sm:justify-between">
          <p>Live schedule checks in Asia/Manila time</p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="transition hover:text-espresso hover:underline"
            >
              OpenStreetMap
            </a>
            <a
              href="https://openfreemap.org"
              target="_blank"
              rel="noopener noreferrer"
              className="transition hover:text-espresso hover:underline"
            >
              OpenFreeMap
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
