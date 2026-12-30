import Image from "next/image";

const ASSETS = {
  default: {
    src: "/brand/kapewhere-logo.png",
    width: 1200,
    height: 366,
    sizes: "(max-width: 640px) 100px, 140px",
  },
  beta: {
    src: "/brand/kapewhere-logo-beta.png",
    width: 1200,
    height: 313,
    sizes: "(max-width: 640px) 120px, 180px",
  },
  mark: {
    src: "/brand/kapewhere-mark.png",
    width: 446,
    height: 452,
    sizes: "64px",
  },
  glyph: {
    src: "/brand/kapewhere-glyph.png",
    width: 256,
    height: 259,
    sizes: "48px",
  },
  glyphDark: {
    src: "/brand/kapewhere-glyph-dark.png",
    width: 256,
    height: 259,
    sizes: "48px",
  },
} as const;

type BrandLogoProps = {
  variant?: keyof typeof ASSETS;
  className?: string;
  alt?: string;
  preload?: boolean;
};

export default function BrandLogo({
  variant = "default",
  className,
  alt = "KapeWhere",
  preload = false,
}: BrandLogoProps) {
  const asset = ASSETS[variant];

  if (variant === "default" || variant === "beta") {
    return (
      <>
        <Image
          src={asset.src}
          alt={alt}
          width={asset.width}
          height={asset.height}
          sizes={asset.sizes}
          preload={preload}
          className={`${className ?? ""} dark:hidden`.trim()}
        />
        <span
          className={`hidden items-center gap-2 dark:inline-flex ${className ?? ""}`.trim()}
        >
          <Image
            src="/brand/kapewhere-glyph.png"
            alt={alt}
            width={256}
            height={259}
            sizes="36px"
            preload={preload}
            className="h-full w-auto rounded-lg"
          />
          <span className="font-display text-lg font-bold tracking-[-0.02em] text-[#f5efe6] sm:text-xl">
            Kape<span className="text-amber-400">Where</span>
          </span>
          {variant === "beta" && (
            <span className="rounded-full border border-white/25 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#b8a998]">
              Beta
            </span>
          )}
        </span>
      </>
    );
  }

  return (
    <Image
      src={asset.src}
      alt={alt}
      width={asset.width}
      height={asset.height}
      sizes={asset.sizes}
      preload={preload}
      className={className}
    />
  );
}
