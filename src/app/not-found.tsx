import Link from "next/link";
import { Search } from "lucide-react";
import BrandLogo from "@/components/brand-logo";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <BrandLogo variant="mark" preload className="h-14 w-auto" />
      <h1 className="mt-5 font-display text-4xl font-semibold">
        Wala na yata ito.
      </h1>
      <p className="mt-2 text-sm leading-6 text-espresso/65">
        The page you&apos;re looking for doesn&apos;t exist. Maybe the cafe
        closed, or the link has a typo.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/explore"
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90"
        >
          <Search className="size-4 text-amber-300" />
          Explore cafes
        </Link>
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-lg border border-espresso/15 bg-white px-5 text-sm font-semibold text-espresso transition hover:border-espresso/30"
        >
          Back home
        </Link>
      </div>
    </div>
  );
}
