import Link from "next/link";
import BrandLogo from "@/components/brand-logo";
import { CookieSettingsTrigger } from "@/components/cookie-settings-trigger";
import DitherBackground from "@/components/dither-background";

export default function SiteFooter() {
  return (
    <footer className="relative mt-auto overflow-hidden border-t border-espresso/10 bg-[#f4efe6]/75">
      <DitherBackground variant="subtle" />
      <div className="relative mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-md">
          <Link href="/" aria-label="KapeWhere home" className="inline-flex">
            <BrandLogo className="h-7 w-auto" />
          </Link>
          <p className="mt-2 text-xs leading-5 text-espresso/65">
            A student-built beta for finding great cafes nearby — live open
            hours, walking routes, and OpenStreetMap discovery.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-espresso/65">
          <Link href="/" className="transition hover:text-espresso">
            Home
          </Link>
          <Link href="/explore" className="transition hover:text-espresso">
            Explore
          </Link>
          <Link href="/cafes" className="transition hover:text-espresso">
            All Cafés
          </Link>
          <Link href="/suggest" className="transition hover:text-espresso">
            Suggest a cafe
          </Link>
          <Link href="/about" className="transition hover:text-espresso">
            About
          </Link>
          <Link href="/cookies" className="transition hover:text-espresso">
            Cookies
          </Link>
          <CookieSettingsTrigger />
        </div>
      </div>
    </footer>
  );
}
