import Link from "next/link";
import { Coffee, Plus } from "lucide-react";

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-espresso/10 bg-cream/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-espresso text-cream shadow-sm">
            <Coffee className="size-5" />
          </span>
          <span className="font-display text-xl font-semibold tracking-tight">
            KapeWhere
          </span>
          <span className="hidden rounded-full border border-espresso/15 bg-white/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-espresso/65 sm:inline">
            beta
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/"
            className="hidden rounded-lg px-3 py-2 text-sm font-medium text-espresso/65 transition hover:bg-espresso/5 hover:text-espresso sm:inline-flex"
          >
            Find cafes
          </Link>
          <Link
            href="/suggest"
            className="inline-flex items-center gap-1.5 rounded-lg bg-espresso px-3 py-2 text-sm font-semibold text-cream transition hover:bg-espresso/90"
          >
            <Plus className="size-4" />
            <span className="hidden sm:inline">Suggest a cafe</span>
            <span className="sm:hidden">Suggest</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
