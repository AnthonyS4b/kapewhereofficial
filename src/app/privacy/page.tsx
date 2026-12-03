import type { Metadata } from "next";
import Link from "next/link";
import LegalDocumentLayout, {
  type LegalSectionItem,
  type LegalSummaryPoint,
} from "@/components/legal-document-layout";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How KapeWhere handles location lookups, Google sign-in accounts, saved cafes, community submissions, cookies, and your privacy rights.",
};

const SUMMARY_POINTS: readonly LegalSummaryPoint[] = [
  {
    title: "Guest browsing stays anonymous",
    detail:
      "Searching Philippine districts, filtering cafes, and loading routes require no account or login.",
  },
  {
    title: "In-session location only",
    detail:
      "GPS coordinates center the map and compute walking routes for your request without saving location history.",
  },
  {
    title: "No third-party ad trackers",
    detail:
      "We do not sell personal information or load third-party behavioral advertising networks.",
  },
];

const THIRD_PARTY_SERVICES = [
  {
    provider: "Supabase (Auth & Database)",
    purpose:
      "Stores Google sign-in user profiles, synced saved cafes, and moderated cafe suggestions.",
  },
  {
    provider: "Google OAuth",
    purpose:
      "Authenticates optional sign-in using your Google name, email address, and profile avatar.",
  },
  {
    provider: "OpenStreetMap / Overpass & Nominatim",
    purpose:
      "Resolves neighborhood searches and loads public coffee shop coordinates and schedule tags.",
  },
  {
    provider: "OpenFreeMap / OpenMapTiles",
    purpose: "Serves vector map tiles displayed inside the interactive map.",
  },
  {
    provider: "Valhalla & OSRM Routing",
    purpose:
      "Calculates walking and driving routes between your chosen origin and selected cafe.",
  },
] as const;

const SECTIONS: readonly LegalSectionItem[] = [
  {
    id: "overview",
    heading: "1. Overview and scope",
    content: (
      <p>
        This Privacy Policy explains how KapeWhere collects, uses, and protects
        information when you browse coffee shops, request directions, sign in
        with Google, or submit cafe updates on our website and Progressive Web
        App (PWA). KapeWhere aims to align with the principles of the
        Philippine Data Privacy Act of 2012 (Republic Act No. 10173):
        transparency, legitimate purpose, and proportionality.
      </p>
    ),
  },
  {
    id: "information-we-collect",
    heading: "2. Information we collect",
    content: (
      <>
        <p>
          Depending on which features you use, KapeWhere processes only the
          minimum information needed to respond to your request:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Account details (optional Google sign-in):</strong> When you
            sign in through Google, we receive your name, email address, Google
            account identifier, and profile photo URL via Supabase Auth so we
            can sync your saved cafes and display your contributor history.
          </li>
          <li>
            <strong>Saved cafes and community submissions:</strong> Spots you
            bookmark on your shortlist, plus details you voluntarily submit via{" "}
            <Link
              href="/suggest"
              className="font-semibold text-caramel-ink underline-offset-2 hover:underline"
            >
              Suggest a cafe
            </Link>{" "}
            (such as cafe name, coordinates, Wi-Fi Mbps, outlet coverage,
            opening hours, and notes).
          </li>
          <li>
            <strong>Location and search inputs:</strong> If you tap &ldquo;Near
            me&rdquo; or grant browser GPS permission, or type a district name
            or map center, those coordinates are passed to our discovery and
            routing endpoints to return nearby cafes and route steps.
          </li>
          <li>
            <strong>Essential browser storage and cookies:</strong> Consent
            choices, authentication cookies when signed in, and local browser
            cache keys documented on our{" "}
            <Link
              href="/cookies"
              className="font-semibold text-caramel-ink underline-offset-2 hover:underline"
            >
              Cookie Policy
            </Link>{" "}
            page.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "location-and-routes",
    heading: "3. How location and route queries work",
    content: (
      <>
        <p>
          When you share browser geolocation or drag the map to search an area,
          KapeWhere sends the active latitude and longitude strictly to locate
          nearby coffee shops and calculate pedestrian or driving directions. We
          do not build background movement logs or continuous GPS tracking
          profiles.
        </p>
        <p>
          If you explicitly choose an external link such as &ldquo;Open in
          Google Maps instead&rdquo;, you leave KapeWhere and Google&apos;s own
          privacy terms apply.
        </p>
      </>
    ),
  },
  {
    id: "third-party-services",
    heading: "4. Infrastructure and map service providers",
    content: (
      <>
        <p>
          KapeWhere relies on open geography services and cloud auth/storage
          providers to deliver live maps, schedules, and optional account sync:
        </p>
        <div className="my-4 overflow-x-auto rounded-xl border border-espresso/15 bg-white">
          <table className="w-full min-w-[440px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-espresso/15 bg-[#f5efe6] font-mono text-[11px] font-semibold text-espresso">
                <th className="px-4 py-2.5">Service</th>
                <th className="px-4 py-2.5">Role in KapeWhere</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-espresso/10">
              {THIRD_PARTY_SERVICES.map((item) => (
                <tr key={item.provider}>
                  <td className="px-4 py-3 font-semibold text-espresso">
                    {item.provider}
                  </td>
                  <td className="px-4 py-3 leading-5 text-espresso/75">
                    {item.purpose}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    ),
  },
  {
    id: "cookies-storage",
    heading: "5. Cookies and local storage",
    content: (
      <p>
        KapeWhere keeps browser storage minimal and avoids advertising cookies.
        You can review every cookie key and localStorage entry, or update your
        cookie consent settings at any time, on the{" "}
        <Link
          href="/cookies"
          className="font-semibold text-caramel-ink underline-offset-2 hover:underline"
        >
          Cookies &amp; privacy
        </Link>{" "}
        page.
      </p>
    ),
  },
  {
    id: "retention-and-rights",
    heading: "6. Data retention and your rights",
    content: (
      <>
        <p>
          You can clear your saved shortlist or sign out directly from{" "}
          <Link
            href="/me"
            className="font-semibold text-caramel-ink underline-offset-2 hover:underline"
          >
            My Account
          </Link>{" "}
          and clear local browser storage through your browser settings at any
          time. Approved cafe directory listings may remain public after
          publication without exposing your email address.
        </p>
        <p>
          Under applicable privacy law (including RA 10173), you may request
          access to, correction of, or deletion of your signed-in account record
          and submission history by emailing{" "}
          <a
            href="mailto:contact@kapewhere.ph"
            className="font-semibold text-caramel-ink underline-offset-2 hover:underline"
          >
            contact@kapewhere.ph
          </a>
          .
        </p>
      </>
    ),
  },
  {
    id: "updates",
    heading: "7. Changes to this policy",
    content: (
      <p>
        As KapeWhere adds new community features or changes data processors, we
        will update this page and revise the effective date above. Continued use
        of KapeWhere after an update means the updated policy applies.
      </p>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalDocumentLayout
      activePath="/privacy"
      title="Privacy Policy"
      subtitle="Plain-language explanation of what information KapeWhere needs to run maps, walking routes, and optional Google sign-in—and what we leave untouched."
      effectiveDate="December 4, 2026"
      summaryPoints={SUMMARY_POINTS}
      sections={SECTIONS}
    />
  );
}
