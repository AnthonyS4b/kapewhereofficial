import type { Metadata, Viewport } from "next";
import {
  Bricolage_Grotesque,
  IBM_Plex_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import CookieConsentBanner from "@/components/cookie-consent-banner";
import MobileBottomNav from "@/components/mobile-bottom-nav";
import OfflineBanner from "@/components/offline-banner";
import PwaManager from "@/components/pwa-manager";
import SiteFooter from "@/components/site-footer";
import SiteHeader from "@/components/site-header";
import Toaster from "@/components/toaster";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "KapeWhere",
  title: {
    default: "KapeWhere — Find a cafe worth the trip",
    template: "%s · KapeWhere",
  },
  description:
    "Live cafe hours, walking routes, photos, and local cafe details across the Philippines.",
  keywords: [
    "coffee shops Philippines",
    "cafes near me Philippines",
    "open cafes Philippines",
    "study cafe Philippines",
    "KapeWhere",
  ],
  appleWebApp: {
    capable: true,
    title: "KapeWhere",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
  openGraph: {
    title: "KapeWhere — Find a cafe worth the trip",
    description:
      "Live cafe hours, walking routes, photos, and local cafe details across the Philippines.",
    type: "website",
    locale: "en_PH",
    siteName: "KapeWhere",
  },
  twitter: {
    card: "summary_large_image",
    title: "KapeWhere — Find a cafe worth the trip",
    description:
      "Live cafe hours, walking routes, photos, and local cafe details across the Philippines.",
  },
};

export const viewport: Viewport = {
  themeColor: "#231a12",
  colorScheme: "light",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${bricolage.variable} ${jakarta.variable} ${plexMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        suppressHydrationWarning
        className="flex min-h-full flex-col bg-cream pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] text-espresso dark:bg-[#14100d] dark:text-[#f5efe6] lg:pb-0"
      >
        <div data-public-chrome="" className="contents">
          <SiteHeader />
          <OfflineBanner />
        </div>
        <main className="flex-1">{children}</main>
        <div data-public-chrome="" className="contents">
          <SiteFooter />
          <MobileBottomNav />
          <PwaManager />
          <CookieConsentBanner />
        </div>
        <Toaster />
      </body>
    </html>
  );
}
