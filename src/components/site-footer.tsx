import Link from "next/link";
import { Coffee } from "lucide-react";

export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-espresso/10 bg-[#f4efe6]">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-md">
          <p className="flex items-center gap-2 text-sm font-semibold text-espresso">
            <Coffee className="size-4 text-caramel" />
            KapeWhere
          </p>
          <p className="mt-2 text-xs leading-5 text-espresso/65">
            A student-built beta for finding cafes you can actually work from.
            Cafe details are sample data for now — verify before you go.
          </p>
        </div>
        <div className="flex gap-6 text-xs text-espresso/65">
          <Link href="/" className="transition hover:text-espresso">
            Find cafes
          </Link>
          <Link href="/suggest" className="transition hover:text-espresso">
            Suggest a cafe
          </Link>
          <a
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
            className="transition hover:text-espresso"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
