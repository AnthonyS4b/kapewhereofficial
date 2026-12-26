import Image from "next/image";
import {
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Lock,
  MonitorDown,
  MoreVertical,
  PlusSquare,
  RotateCw,
  Share,
  Smartphone,
  Star,
  X,
} from "lucide-react";

function StatusSignals() {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {/* Signal bars */}
      <svg viewBox="0 0 14 10" className="h-2.5 w-3.5 fill-current">
        <rect x="0" y="6.5" width="2.2" height="3.5" rx="0.6" />
        <rect x="3.5" y="4.5" width="2.2" height="5.5" rx="0.6" />
        <rect x="7" y="2.5" width="2.2" height="7.5" rx="0.6" />
        <rect x="10.5" y="0.5" width="2.2" height="9.5" rx="0.6" opacity="0.35" />
      </svg>
      {/* Battery */}
      <span className="inline-flex items-center">
        <span className="flex h-2.5 w-4.5 items-center rounded-[3px] border border-current/70 p-[1.5px]">
          <span className="h-full w-4/5 rounded-[1px] bg-current" />
        </span>
        <span className="ml-[1px] h-1 w-[1.5px] rounded-r-full bg-current/60" />
      </span>
    </span>
  );
}

function PhoneFrame({
  variant = "ios",
  caption,
  children,
}: {
  variant?: "ios" | "android";
  caption: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="flex flex-col items-center">
      <div className="relative w-full max-w-[272px] rounded-[2.45rem] border-[6px] border-[#1d1814] bg-[#1d1814] shadow-[0_24px_55px_-28px_rgba(35,26,18,0.55)] ring-1 ring-black/10 dark:border-[#352b23] dark:bg-[#0d0a08] dark:ring-white/10">
        <div className="relative flex aspect-[9/18] flex-col overflow-hidden rounded-[2rem] bg-[#faf7f2] dark:bg-[#14100d]">
          {/* Single clean OS status bar */}
          <div className="relative z-30 flex h-8 shrink-0 items-center justify-between border-b border-black/[0.04] bg-[#faf7f2] px-4 text-[10px] font-semibold tracking-tight text-espresso dark:border-white/[0.06] dark:bg-[#14100d] dark:text-[#f5efe6]">
            <span>9:41</span>
            {variant === "ios" ? (
              <span
                aria-hidden="true"
                className="h-4 w-16 rounded-full bg-[#16120e] dark:bg-black"
              />
            ) : (
              <span
                aria-hidden="true"
                className="size-2.5 rounded-full bg-[#16120e] dark:bg-black"
              />
            )}
            <StatusSignals />
          </div>

          <div className="relative min-h-0 flex-1 overflow-hidden">
            {children}
          </div>
        </div>
      </div>
      <figcaption className="mt-2.5 max-w-[272px] text-center text-[11px] leading-4 text-espresso/60 dark:text-[#b8a998]">
        {caption}
      </figcaption>
    </figure>
  );
}

/**
 * Crops the outer titanium bezel and baked-in status bar/Dynamic Island out of
 * `mock-phone-light.png` / `mock-phone-dark.png` (808×1646, bezel x=42, app top y=148)
 * so only the real KapeWhere screen sits flush inside our single browser frame.
 */
function CroppedAppScreen({ dimmed = false }: { dimmed?: boolean }) {
  return (
    <div
      className={`h-full w-full overflow-hidden bg-[#faf7f2] dark:bg-[#14100d] ${
        dimmed ? "brightness-[0.84] saturate-[0.9] blur-[1px]" : ""
      }`}
    >
      <div
        className="relative"
        style={{
          width: "111.6%",
          left: "-5.8%",
          marginTop: "-20.44%",
          aspectRatio: "808 / 1646",
        }}
      >
        <Image
          src="/images/mock-phone-light.png"
          alt="Sample KapeWhere mobile map screen"
          fill
          sizes="304px"
          className="block object-cover dark:hidden"
        />
        <Image
          src="/images/mock-phone-dark.png"
          alt="Sample KapeWhere mobile map screen in dark mode"
          fill
          sizes="304px"
          className="hidden object-cover dark:block"
        />
      </div>
    </div>
  );
}

function CalloutBadge({
  text,
  pointer = "none",
}: {
  text: string;
  pointer?: "up" | "down" | "none";
}) {
  return (
    <span className="relative inline-flex flex-col items-center">
      {pointer === "up" && (
        <span
          aria-hidden="true"
          className="-mb-1 size-2 rotate-45 bg-caramel dark:bg-amber-400"
        />
      )}
      <span className="relative z-10 inline-flex items-center whitespace-nowrap rounded-full bg-caramel px-2.5 py-0.5 text-[10px] font-bold leading-4 text-white shadow-md ring-2 ring-white dark:bg-amber-400 dark:text-[#14100d] dark:ring-[#1c1612]">
        {text}
      </span>
      {pointer === "down" && (
        <span
          aria-hidden="true"
          className="-mt-1 size-2 rotate-45 bg-caramel dark:bg-amber-400"
        />
      )}
    </span>
  );
}

export function IosStep1ShareMockup() {
  return (
    <PhoneFrame
      variant="ios"
      caption="Sample iPhone Safari screenshot — Share sits centered in the bottom toolbar."
    >
      <CroppedAppScreen />

      {/* Safari bottom toolbar with dedicated non-overlapping callout strip */}
      <div className="absolute inset-x-0 bottom-0 z-20 border-t border-black/10 bg-[#f6f3ee]/97 px-3 pb-2 pt-2.5 shadow-[0_-8px_24px_-16px_rgba(35,26,18,0.28)] backdrop-blur-md dark:border-white/10 dark:bg-[#1e1915]/97">
        {/* Address bar — completely unobstructed */}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-1.5 text-[10px] font-medium text-espresso shadow-xs ring-1 ring-black/[0.06] dark:bg-[#2a231d] dark:text-[#f5efe6] dark:ring-white/10">
          <span className="font-serif text-[10px] font-semibold opacity-60">
            AA
          </span>
          <span className="inline-flex items-center gap-1 truncate">
            <Lock className="size-2.5 shrink-0 opacity-55" aria-hidden="true" />
            <span>kapewhere.ph</span>
          </span>
          <RotateCw className="size-2.5 shrink-0 opacity-55" aria-hidden="true" />
        </div>

        {/* Safari navigation & Share icon row */}
        <div className="mt-2.5 flex items-center justify-around text-sky-600 dark:text-sky-400">
          <ChevronLeft className="size-4 opacity-45" aria-hidden="true" />
          <ChevronRight className="size-4 opacity-25" aria-hidden="true" />

          <span className="grid size-8 place-items-center rounded-xl bg-amber-100 text-caramel-ink ring-2 ring-caramel dark:bg-amber-400/20 dark:text-amber-300 dark:ring-amber-400">
            <Share className="size-4" aria-hidden="true" />
          </span>

          <BookOpen className="size-4 opacity-70" aria-hidden="true" />
          <Copy className="size-3.5 opacity-70" aria-hidden="true" />
        </div>

        {/* Dedicated callout lane below the Share icon — zero overlap */}
        <div className="mt-1 flex justify-center">
          <CalloutBadge text="1. Tap Share" pointer="up" />
        </div>

        {/* Home indicator */}
        <div
          aria-hidden="true"
          className="mx-auto mt-2 h-1 w-24 rounded-full bg-espresso/20 dark:bg-white/25"
        />
      </div>
    </PhoneFrame>
  );
}

export function IosStep2AddHomeMockup() {
  return (
    <PhoneFrame
      variant="ios"
      caption="Sample iPhone Share Sheet — scroll slightly down to find Add to Home Screen."
    >
      <CroppedAppScreen dimmed />

      {/* Share Sheet with callout floating cleanly above the sheet edge */}
      <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col">
        <div className="mb-2 flex justify-center">
          <CalloutBadge text="2. Tap Add to Home Screen" pointer="down" />
        </div>

        <div className="rounded-t-3xl border-t border-black/10 bg-[#f2f2f7] px-3 pb-2.5 pt-2 shadow-[0_-10px_30px_-14px_rgba(0,0,0,0.35)] dark:border-white/10 dark:bg-[#1c1b1e]">
          <div
            aria-hidden="true"
            className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-black/20 dark:bg-white/25"
          />

          <div className="flex items-center gap-2.5 rounded-2xl bg-white px-2.5 py-2 shadow-xs dark:bg-[#2c2a2f]">
            <Image
              src="/icons/icon-192.png"
              alt="KapeWhere icon"
              width={28}
              height={28}
              className="size-7 shrink-0 rounded-lg"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-bold text-espresso dark:text-[#f5efe6]">
                KapeWhere
              </p>
              <p className="truncate text-[9px] text-espresso/55 dark:text-[#b8a998]">
                kapewhere.ph
              </p>
            </div>
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-black/[0.06] text-espresso/55 dark:bg-white/10 dark:text-[#d8cdc0]">
              <X className="size-3" aria-hidden="true" />
            </span>
          </div>

          <div className="mt-2.5 space-y-1 rounded-2xl bg-white p-1.5 text-[10px] text-espresso shadow-xs dark:bg-[#2c2a2f] dark:text-[#f5efe6]">
            <div className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-espresso/75 dark:text-[#d8cdc0]">
              <span>Copy</span>
              <Copy className="size-3.5 opacity-60" aria-hidden="true" />
            </div>
            <div className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-espresso/75 dark:text-[#d8cdc0]">
              <span>Add Bookmark</span>
              <Bookmark className="size-3.5 opacity-60" aria-hidden="true" />
            </div>
            <div className="flex items-center justify-between rounded-xl bg-amber-50 px-2.5 py-2 font-bold text-espresso ring-2 ring-caramel dark:bg-amber-400/15 dark:text-amber-200 dark:ring-amber-400">
              <span>Add to Home Screen</span>
              <PlusSquare
                className="size-3.5 shrink-0 text-caramel-ink dark:text-amber-300"
                aria-hidden="true"
              />
            </div>
            <div className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-espresso/55 dark:text-[#b8a998]">
              <span>Add to Reading List</span>
              <BookOpen className="size-3.5 opacity-60" aria-hidden="true" />
            </div>
          </div>

          <div
            aria-hidden="true"
            className="mx-auto mt-2.5 h-1 w-24 rounded-full bg-espresso/20 dark:bg-white/25"
          />
        </div>
      </div>
    </PhoneFrame>
  );
}

export function IosStep3ConfirmMockup() {
  return (
    <PhoneFrame
      variant="ios"
      caption="Sample iOS confirmation sheet — tap Add and KapeWhere appears on your Home Screen."
    >
      <div className="flex h-full flex-col bg-[#f2f2f7] dark:bg-[#19181b]">
        {/* Sheet Header */}
        <div className="flex items-center justify-between border-b border-black/[0.08] bg-white px-3 py-3 text-[11px] dark:border-white/10 dark:bg-[#242227]">
          <span className="font-medium text-sky-600 dark:text-sky-400">
            Cancel
          </span>
          <span className="font-semibold text-espresso dark:text-[#f5efe6]">
            Add to Home
          </span>
          <span className="rounded-lg bg-amber-50 px-2 py-0.5 font-bold text-sky-600 ring-2 ring-caramel dark:bg-amber-400/20 dark:text-sky-300 dark:ring-amber-400">
            Add
          </span>
        </div>

        {/* Dedicated non-overlapping callout row directly under Add */}
        <div className="flex justify-end px-2 pt-1.5">
          <CalloutBadge text="3. Tap Add" pointer="up" />
        </div>

        {/* App identity card */}
        <div className="mt-4 space-y-3 px-3">
          <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-xs dark:bg-[#2c2a2f]">
            <Image
              src="/icons/icon-192.png"
              alt="KapeWhere app icon"
              width={48}
              height={48}
              className="size-12 shrink-0 rounded-xl shadow-sm"
            />
            <div className="min-w-0 flex-1">
              <p className="border-b border-black/[0.08] pb-1.5 text-xs font-semibold text-espresso dark:border-white/10 dark:text-[#f5efe6]">
                KapeWhere
              </p>
              <p className="mt-1.5 truncate text-[10px] text-espresso/55 dark:text-[#b8a998]">
                https://kapewhere.ph/
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-2.5 text-[11px] font-medium text-espresso shadow-xs dark:bg-[#2c2a2f] dark:text-[#f5efe6]">
            <span>Open as Web App</span>
            <span
              aria-hidden="true"
              className="flex h-5 w-9 items-center justify-end rounded-full bg-emerald-500 p-0.5"
            >
              <span className="size-4 rounded-full bg-white shadow-xs" />
            </span>
          </div>

          <p className="px-1 text-center text-[10px] leading-4 text-espresso/55 dark:text-[#b8a998]">
            Launches full-screen with its own Home Screen icon.
          </p>
        </div>

        <div
          aria-hidden="true"
          className="mx-auto mb-2.5 mt-auto h-1 w-24 rounded-full bg-espresso/20 dark:bg-white/25"
        />
      </div>
    </PhoneFrame>
  );
}

export function AndroidStep1MenuMockup() {
  return (
    <PhoneFrame
      variant="android"
      caption="Sample Android Chrome screenshot — tap ⋮ at the top right, then choose Install app."
    >
      <div className="relative h-full w-full">
        <CroppedAppScreen dimmed />

        {/* Chrome Top Address Bar */}
        <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 border-b border-black/10 bg-[#f6f1e8] px-2.5 py-2 dark:border-white/10 dark:bg-[#211b16]">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[10px] text-espresso/85 ring-1 ring-black/[0.06] dark:bg-[#2d251e] dark:text-[#f5efe6] dark:ring-white/10">
            <Lock className="size-2.5 shrink-0 opacity-55" aria-hidden="true" />
            <span className="truncate">kapewhere.ph</span>
          </div>
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-amber-100 text-caramel-ink ring-2 ring-caramel dark:bg-amber-400/20 dark:text-amber-300 dark:ring-amber-400">
            <MoreVertical className="size-3.5" aria-hidden="true" />
          </span>
        </div>

        {/* Open Overflow Menu + non-overlapping callout below */}
        <div className="absolute right-2.5 top-12 z-30 flex flex-col items-end">
          <div className="w-44 rounded-2xl border border-black/10 bg-white p-1.5 text-[10px] text-espresso shadow-2xl dark:border-white/12 dark:bg-[#26201b] dark:text-[#f5efe6]">
            <div className="rounded-lg px-2.5 py-1.5 opacity-65">New tab</div>
            <div className="rounded-lg px-2.5 py-1.5 opacity-65">Share…</div>
            <div className="rounded-lg px-2.5 py-1.5 opacity-65">
              Find in page
            </div>
            <div className="my-0.5 flex items-center gap-2 rounded-xl bg-amber-50 px-2.5 py-2 font-bold text-espresso ring-2 ring-caramel dark:bg-amber-400/15 dark:text-amber-200 dark:ring-amber-400">
              <Smartphone
                className="size-3.5 shrink-0 text-caramel-ink dark:text-amber-300"
                aria-hidden="true"
              />
              <span>Install app</span>
            </div>
            <div className="rounded-lg px-2.5 py-1.5 opacity-55">
              Desktop site
            </div>
          </div>

          <div className="mt-2">
            <CalloutBadge text="1. Tap Install app" pointer="up" />
          </div>
        </div>
      </div>
    </PhoneFrame>
  );
}

export function AndroidStep2ConfirmMockup() {
  return (
    <PhoneFrame
      variant="android"
      caption="Sample Android Chrome confirmation dialog — works the same from our Install prompt."
    >
      <div className="relative h-full w-full">
        <CroppedAppScreen dimmed />

        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/30 p-3.5">
          <div className="w-full rounded-2xl bg-white p-4 shadow-2xl dark:bg-[#25201c]">
            <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
              Install app
            </p>
            <div className="mt-3 flex items-center gap-2.5">
              <Image
                src="/icons/icon-192.png"
                alt="KapeWhere icon"
                width={38}
                height={38}
                className="size-9 shrink-0 rounded-xl shadow-xs"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-espresso dark:text-[#f5efe6]">
                  KapeWhere
                </p>
                <p className="truncate text-[10px] text-espresso/60 dark:text-[#b8a998]">
                  kapewhere.ph
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2 text-[10px] font-semibold">
              <span className="px-2 py-1 text-espresso/60 dark:text-[#b8a998]">
                Cancel
              </span>
              <span className="inline-flex rounded-full bg-espresso px-3.5 py-1.5 text-cream ring-2 ring-caramel ring-offset-1 dark:bg-amber-400 dark:text-[#14100d] dark:ring-amber-300 dark:ring-offset-[#25201c]">
                Install
              </span>
            </div>
          </div>

          <div className="mt-2 flex w-full justify-end pr-3">
            <CalloutBadge text="2. Tap Install" pointer="up" />
          </div>
        </div>
      </div>
    </PhoneFrame>
  );
}

export function DesktopInstallMockup() {
  return (
    <figure className="w-full">
      <div className="overflow-hidden rounded-2xl border border-espresso/16 bg-white shadow-[0_24px_55px_-30px_rgba(35,26,18,0.45)] dark:border-white/14 dark:bg-[#1c1612]">
        {/* Browser Chrome Bar */}
        <div className="flex items-center gap-3 border-b border-espresso/10 bg-[#f4efe6] px-4 py-2.5 dark:border-white/10 dark:bg-[#241d17]">
          <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-rose-400/80" />
            <span className="size-2.5 rounded-full bg-amber-400/80" />
            <span className="size-2.5 rounded-full bg-emerald-400/80" />
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-full border border-espresso/12 bg-white px-3.5 py-1.5 text-xs text-espresso/80 dark:border-white/12 dark:bg-[#16120e] dark:text-[#d8cdc0]">
            <div className="flex min-w-0 items-center gap-2">
              <Lock className="size-3 shrink-0 opacity-55" aria-hidden="true" />
              <span className="truncate font-mono text-[11px]">
                https://kapewhere.ph/explore
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="grid size-6 place-items-center rounded-md bg-amber-100 text-caramel-ink ring-2 ring-caramel dark:bg-amber-400/20 dark:text-amber-300 dark:ring-amber-400">
                <MonitorDown className="size-3.5" aria-hidden="true" />
              </span>
              <Star className="size-3.5 opacity-45" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Browser Content Preview + Install Popover */}
        <div className="relative min-h-[260px] bg-gradient-to-br from-[#faf7f2] to-[#efe7d9] p-5 pb-10 dark:from-[#191410] dark:to-[#120e0b] sm:min-h-[270px] sm:p-7">
          <div className="max-w-xs space-y-2 opacity-55">
            <div className="h-4 w-36 rounded bg-espresso/15 dark:bg-white/15" />
            <div className="h-3 w-52 rounded bg-espresso/10 dark:bg-white/10" />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="h-16 rounded-xl bg-white/80 ring-1 ring-espresso/10 dark:bg-[#251d17] dark:ring-white/10" />
              <div className="h-16 rounded-xl bg-white/80 ring-1 ring-espresso/10 dark:bg-[#251d17] dark:ring-white/10" />
            </div>
          </div>

          {/* Popover + non-overlapping callout beneath it */}
          <div className="mt-5 ml-auto flex w-full max-w-[270px] flex-col items-end sm:absolute sm:right-6 sm:top-5 sm:mt-0">
            <div className="w-full rounded-2xl border border-espresso/14 bg-white p-4 shadow-2xl dark:border-white/14 dark:bg-[#26201b]">
              <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                Install app?
              </p>
              <div className="mt-3 flex items-center gap-3">
                <Image
                  src="/icons/icon-192.png"
                  alt="KapeWhere desktop app icon"
                  width={40}
                  height={40}
                  className="size-10 shrink-0 rounded-xl shadow-xs"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-espresso dark:text-[#f5efe6]">
                    KapeWhere
                  </p>
                  <p className="truncate text-[11px] text-espresso/60 dark:text-[#b8a998]">
                    kapewhere.ph
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2">
                <span className="rounded-lg border border-espresso/14 px-3 py-1.5 text-xs font-semibold text-espresso/75 dark:border-white/14 dark:text-[#d8cdc0]">
                  Cancel
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-espresso px-3.5 py-1.5 text-xs font-semibold text-cream ring-2 ring-caramel ring-offset-1 dark:bg-amber-400 dark:text-[#14100d] dark:ring-amber-300 dark:ring-offset-[#26201b]">
                  <Download className="size-3.5" aria-hidden="true" />
                  Install
                </span>
              </div>
            </div>

            <div className="mt-2 pr-3">
              <CalloutBadge text="Click Install" pointer="up" />
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-2.5 text-center text-[11px] leading-4 text-espresso/60 dark:text-[#b8a998]">
        Sample Chrome / Edge desktop screenshot — look for the install icon inside the right edge of the address bar.
      </figcaption>
    </figure>
  );
}
