import Image from "next/image";

export default function HeroPhoneDemo() {
  return (
    <div className="flex w-full max-w-full justify-center overflow-hidden lg:justify-end lg:overflow-visible">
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
          className="absolute z-10 overflow-hidden bg-[#faf7f2]"
        >
          <Image
            src="/images/hero-app-screen.png"
            alt="KapeWhere app live map showing open cafes and work-friendly details in Makati"
            fill
            priority
            sizes="(max-width: 640px) 166px, (max-width: 1024px) 205px, 223px"
            className="object-cover"
          />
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
  );
}
