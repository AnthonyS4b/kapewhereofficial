import type { Metadata } from "next";
import Link from "next/link";
import LegalDocumentLayout, {
  type LegalSectionItem,
  type LegalSummaryPoint,
} from "@/components/legal-document-layout";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms of service for using KapeWhere maps, Work Score ratings, opening hours, walking routes, and contributing cafe updates.",
};

const SUMMARY_POINTS: readonly LegalSummaryPoint[] = [
  {
    title: "Free map and route lookups",
    detail:
      "You may browse Philippine cafe schedules, Work Scores, and routes for personal study or remote-work planning.",
  },
  {
    title: "Schedules & specs are estimates",
    detail:
      "Cafe hours, Wi-Fi speeds, outlets, and prices change locally; confirm directly with the venue before long trips.",
  },
  {
    title: "Honest community updates",
    detail:
      "Suggested listings and corrections are moderated and must reflect genuine cafe details without spam or abuse.",
  },
];

const SECTIONS: readonly LegalSectionItem[] = [
  {
    id: "acceptance",
    heading: "1. Accepting these terms",
    content: (
      <p>
        By accessing or using KapeWhere (including our web app, map explorer,
        directory, and Progressive Web App), you agree to follow these Terms &amp;
        Conditions and our{" "}
        <Link
          href="/privacy"
          className="font-semibold text-caramel-ink underline-offset-2 hover:underline"
        >
          Privacy Policy
        </Link>
        . If you do not agree with these terms, please stop using KapeWhere.
      </p>
    ),
  },
  {
    id: "what-kapewhere-offers",
    heading: "2. What KapeWhere provides",
    content: (
      <>
        <p>
          KapeWhere provides neighborhood cafe discovery across the Philippines,
          combining curated work-rated listings with live OpenStreetMap coffee
          shop points, Asia/Manila schedule checks, estimated 3-hour stay
          budgets, and walking or driving route previews.
        </p>
        <p>
          The Work Score rubric is an editorial summary of study and remote-work
          factors explained on our{" "}
          <Link
            href="/about"
            className="font-semibold text-caramel-ink underline-offset-2 hover:underline"
          >
            About &amp; Work Score
          </Link>{" "}
          page. Cafes cannot purchase higher scores or paid placement.
        </p>
      </>
    ),
  },
  {
    id: "informational-disclaimer",
    heading: "3. Accuracy of hours, prices, and routes",
    content: (
      <>
        <p>
          Coffee shops frequently adjust holiday hours, seating rules, drink
          prices, and Wi-Fi quality without public notice. While KapeWhere
          evaluates schedules against Asia/Manila time and reviews community
          edits, <strong>all cafe details, stay estimates, and routes are provided for
          informational planning only and without warranty of real-time
          availability.</strong>
        </p>
        <p>
          Always follow local traffic laws, pedestrian signage, and venue house
          rules when commuting or working inside any cafe.
        </p>
      </>
    ),
  },
  {
    id: "accounts-and-fair-use",
    heading: "4. Accounts and acceptable use",
    content: (
      <>
        <p>
          Browsing requires no account. If you choose to sign in with Google to
          sync saved spots or submit updates, you agree not to:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Scrape, mirror, or automate excessive requests against KapeWhere or
            upstream map/routing APIs (Overpass, Nominatim, Valhalla, OSRM).
          </li>
          <li>
            Submit fabricated closures, false Wi-Fi speeds, promotional spam, or
            harassing remarks aimed at cafe staff, owners, or other users.
          </li>
          <li>
            Attempt to bypass moderation, authentication checks, or access
            controls on the platform.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "community-contributions",
    heading: "5. Community suggestions and corrections",
    content: (
      <p>
        When you submit a new cafe or spec update through{" "}
        <Link
          href="/suggest"
          className="font-semibold text-caramel-ink underline-offset-2 hover:underline"
        >
          Suggest a cafe
        </Link>
        , you confirm the facts you share are accurate to the best of your
        firsthand knowledge. By submitting, you grant KapeWhere a non-exclusive,
        royalty-free license to review, edit for formatting, and display those
        listing facts publicly in the directory. KapeWhere may approve, modify,
        or reject submissions at its discretion.
      </p>
    ),
  },
  {
    id: "open-data-attributions",
    heading: "6. Open geography data and third-party links",
    content: (
      <p>
        Map tiles and neighborhood pins incorporate open data from OpenStreetMap
        contributors (&copy; OpenStreetMap contributors), OpenFreeMap,
        OpenMapTiles, and routing via Valhalla / OSRM, each governed by their
        respective open licenses and terms. External links (such as cafe social
        pages or &ldquo;Open in Google Maps instead&rdquo;) are operated by
        third parties outside KapeWhere&apos;s control.
      </p>
    ),
  },
  {
    id: "limitation-of-liability",
    heading: "7. Limitation of liability",
    content: (
      <p>
        To the fullest extent permitted under Philippine law, KapeWhere and its
        maintainers provide the service &ldquo;as is&rdquo; and are not liable
        for closed venues, inaccurate third-party map pins, lost seating, travel
        expenses, or indirect damages arising from use of the site or inability
        to access it.
      </p>
    ),
  },
  {
    id: "governing-law-contact",
    heading: "8. Governing law and contact",
    content: (
      <p>
        These Terms &amp; Conditions are governed by the laws of the Republic of
        the Philippines. For takedown requests, cafe owner corrections, or legal
        questions, email{" "}
        <a
          href="mailto:contact@kapewhere.ph"
          className="font-semibold text-caramel-ink underline-offset-2 hover:underline"
        >
          contact@kapewhere.ph
        </a>
        .
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalDocumentLayout
      activePath="/terms"
      title="Terms & Conditions"
      subtitle="Clear ground rules for using KapeWhere's cafe maps, Work Score listings, directions, and community update tools."
      effectiveDate="December 4, 2026"
      summaryPoints={SUMMARY_POINTS}
      sections={SECTIONS}
    />
  );
}
