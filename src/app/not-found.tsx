import Link from "next/link";
import { Coffee, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-espresso text-cream">
        <Coffee className="size-7" />
      </span>
      <h1 className="mt-5 font-display text-4xl font-semibold">
        Wala na yata ito.
      </h1>
      <p className="mt-2 text-sm leading-6 text-espresso/65">
        The page you&apos;re looking for doesn&apos;t exist. Maybe the cafe
        closed, or the link has a typo.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-espresso px-5 text-sm font-semibold text-cream transition hover:bg-espresso/90"
      >
        <Search className="size-4" />
        Find a cafe
      </Link>
    </div>
  );
}
