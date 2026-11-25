import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import SiteFooter from "@/components/site-footer";
import SiteHeader from "@/components/site-header";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "KapeWhere — Find a cafe you can actually work from",
    template: "%s · KapeWhere",
  },
  description:
    "Verified wifi, outlets, noise, and real 3-hour costs for study and work cafes in the Philippines.",
  keywords: [
    "study cafe Philippines",
    "work cafe Quezon City",
    "cafe with wifi",
    "cafe with outlets",
    "KapeWhere",
  ],
  openGraph: {
    title: "KapeWhere — Find a cafe you can actually work from",
    description:
      "Verified wifi, outlets, noise, and real 3-hour costs for study and work cafes in the Philippines.",
    type: "website",
    locale: "en_PH",
    siteName: "KapeWhere",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-cream text-espresso">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
