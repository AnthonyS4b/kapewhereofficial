import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const MOBILE_PREVIEW_HREF = "/explore?preset=Dasmari%C3%B1as";

function MobileHeroMapPreview() {
  return (
    <Link
      href={MOBILE_PREVIEW_HREF}
      aria-label="Open the KapeWhere live map around Dasmariñas"
      className="group relative mx-auto block w-full max-w-[520px] overflow-hidden rounded-2xl border border-espresso/15 bg-latte shadow-[0_18px_38px_-26px_rgba(35,26,18,0.42)] transition-transform duration-300 ease-out active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel focus-visible:ring-offset-2 focus-visible:ring-offset-cream motion-reduce:transform-none dark:border-white/15 dark:bg-[#251d17] dark:shadow-[0_20px_42px_-26px_rgba(0,0,0,0.6)] dark:focus-visible:ring-amber-400 dark:focus-visible:ring-offset-[#14100d] lg:hidden"
    >
      <div className="relative aspect-video">
        <Image
          src="/images/hero-map-dasmarinas.png"
          alt="KapeWhere map preview with cafe pins around Dasmariñas and ZUS Coffee selected"
          fill
          loading="eager"
          sizes="(max-width: 640px) calc(100vw - 2rem), 520px"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02] motion-reduce:transform-none"
        />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md border border-white/70 bg-[#faf7f2]/90 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-espresso shadow-sm backdrop-blur-sm dark:border-white/15 dark:bg-[#191410]/90 dark:text-[#f5efe6]">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400"
          />
          Map preview
        </span>
      </div>

      <div className="absolute inset-x-0 bottom-0 border-t border-espresso/10 bg-[#faf7f2]/95 px-3.5 py-2.5 backdrop-blur-sm dark:border-white/10 dark:bg-[#191410]/95">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold leading-tight text-espresso dark:text-[#f5efe6]">
              ZUS Coffee
            </p>
            <p className="mt-0.5 truncate text-xs leading-4 text-espresso/65 dark:text-[#b8a998]">
              Dasmariñas · 589 m
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-espresso dark:text-amber-400">
            Open live map
            <ArrowUpRight
              className="size-3.5 transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function HeroPhoneDemo() {
  return (
    <>
      <MobileHeroMapPreview />

      <div className="hidden w-full max-w-full justify-center overflow-hidden lg:flex lg:justify-end lg:overflow-visible">
        {/* Studio Hand Holding Matte Black Titanium iPhone 17 Pro Max */}
        <div className="relative -ml-4 aspect-[656/890] w-[420px] max-w-none shrink-0 sm:ml-0 sm:w-full sm:max-w-[520px] lg:max-w-[565px] lg:translate-x-[18.67%]">
          {/* Edge-to-Edge 6.9" OLED Viewport Aligned Pixel-for-Pixel Inside Smooth Bezel */}
          <div
            style={{
              left: "11.59%",
              top: "4.61%",
              width: "39.48%",
              height: "63.60%",
              borderRadius: "12.74% / 5.83%",
            }}
            className="absolute z-10 overflow-hidden bg-[#faf7f2] dark:bg-[#14100d]"
          >
            {/* Crop out outer bezel of mock-phone-light/dark so screen fits flush inside the hand's frame */}
            <div
              style={{
                left: "-5.49%",
                top: "-2.35%",
                width: "110.99%",
                height: "104.71%",
              }}
              className="relative"
            >
              <Image
                src="/images/mock-phone-light.png"
                alt="KapeWhere mobile app live map and cafe preview in light mode"
                fill
                priority
                sizes="(max-width: 640px) 184px, (max-width: 1024px) 228px, 248px"
                className="block object-cover dark:hidden"
              />
              <Image
                src="/images/mock-phone-dark.png"
                alt="KapeWhere mobile app live map and cafe preview in dark mode"
                fill
                priority
                sizes="(max-width: 640px) 184px, (max-width: 1024px) 228px, 248px"
                className="hidden object-cover dark:block"
              />
            </div>
          </div>

          <Image
            src="/images/hero-hand-phone.png"
            alt="Hand holding an iPhone 17 Pro Max showing the KapeWhere mobile app"
            fill
            priority
            sizes="(max-width: 640px) 420px, (max-width: 1024px) 520px, 565px"
            className="pointer-events-none z-0 object-contain object-bottom"
          />
        </div>
      </div>
    </>
  );
}
