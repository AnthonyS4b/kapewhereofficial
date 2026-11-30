import type { Metadata } from "next";
import {
  Bricolage_Grotesque,
  IBM_Plex_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import CookieConsentBanner from "@/components/cookie-consent-banner";
import SiteFooter from "@/components/site-footer";
import SiteHeader from "@/components/site-header";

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

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${jakarta.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-cream text-espresso">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <CookieConsentBanner />
      </body>
    </html>
  );
}
