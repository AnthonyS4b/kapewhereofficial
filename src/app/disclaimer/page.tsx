import type { Metadata } from "next";
import Link from "next/link";
import LegalDocumentLayout, {
  type LegalSectionItem,
  type LegalSummaryPoint,
} from "@/components/legal-document-layout";

export const metadata: Metadata = {
  title: "Disclaimer",
  description:
    "Important disclaimers regarding KapeWhere cafe hours, Wi-Fi and outlet estimates, OpenStreetMap data, Google Maps navigation, and unsponsored listings.",
};

const SUMMARY_POINTS: readonly LegalSummaryPoint[] = [
  {
    title: "Informational planning only",
    detail:
      "Cafe hours, Wi-Fi speeds, outlet availability, and 3-hour spend estimates are snapshots—never live guarantees.",
  },
  {
    title: "Independent & unsponsored",
    detail:
      "Work Scores follow our open 100-point rubric. Coffee shops cannot purchase placement or higher ratings.",
  },
  {
    title: "Open map & external handoff",
    detail:
      "Nationwide pins rely on OpenStreetMap data, and turn-by-turn navigation opens directly in Google Maps.",
  },
];

const SECTIONS: readonly LegalSectionItem[] = [
  {
    id: "informational-only",
    heading: "1. General informational purpose",
    content: (
      <p>
        KapeWhere is an independent Philippine cafe discovery guide designed to
        help students, remote workers, and coffee-goers compare spaces before
        visiting. All venue details, ratings, schedules, and cost estimates are
        provided strictly for general informational planning &ldquo;as is&rdquo;
        and without warranty of real-time seat availability, electrical power,
        or internet uptime.
      </p>
    ),
  },
  {
    id: "hours-prices-scores",
    heading: "2. Opening hours, prices, and Work Scores",
    content: (
      <>
        <p>
          Operating schedules are evaluated against{" "}
          <strong>Asia/Manila (UTC+8)</strong> time, including overnight and
          weekday rules. However, independent cafes frequently change holiday
          hours, table limits, minimum spend policies, and drink prices without
          public notice.
        </p>
        <p>
          Three-hour stay budgets (~₱) are practical estimates rather than
          official menu quotes, and beta or sample listings are labeled as
          placeholders until verified in the field. Always confirm current
          pricing, Wi-Fi access, and laptop policies with cafe staff upon
          arrival.
        </p>
      </>
    ),
  },
  {
    id: "osm-and-unverified",
    heading: "3. OpenStreetMap pins and unverified listings",
    content: (
      <p>
        To provide coverage across the Philippines beyond curated spots,
        KapeWhere displays live coffee shop pins sourced from{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-caramel-ink underline-offset-2 hover:underline dark:text-amber-400"
        >
          OpenStreetMap
        </a>{" "}
        contributors. Because third-party map entries may be incomplete or
        outdated, unverified OpenStreetMap spots explicitly display{" "}
        <strong>&ldquo;Not verified yet&rdquo;</strong> for Wi-Fi speed, outlets,
        room noise, and stay budgets until reviewed by our moderators.
      </p>
    ),
  },
  {
    id: "distance-and-navigation",
    heading: "4. Distance estimates and Google Maps handoff",
    content: (
      <>
        <p>
          In-app distance badges and walk or drive time readouts are{" "}
          <strong>straight-line estimates</strong> calculated in your browser for
          quick comparison. They do not account for traffic, one-way streets,
          overpasses, construction, or restricted subdivision gates.
        </p>
        <p>
          When you tap &ldquo;Directions&rdquo; or &ldquo;Open in Google
          Maps&rdquo;, you leave KapeWhere for turn-by-turn navigation operated
          by Google LLC under Google&apos;s own terms and privacy policies.
          Always follow local traffic laws and pedestrian signage when
          commuting.
        </p>
      </>
    ),
  },
  {
    id: "no-endorsement",
    heading: "5. No commercial affiliation or endorsement",
    content: (
      <p>
        All cafe names, trademarks, addresses, and external social links remain
        the property of their respective owners. Inclusion on KapeWhere does not
        imply sponsorship, partnership, or official endorsement by or of any
        listed coffee shop, nor can any business pay to alter its Work Score or
        search placement.
      </p>
    ),
  },
  {
    id: "photos-and-submissions",
    heading: "6. Photos and community-submitted details",
    content: (
      <p>
        Community updates reflect individual visitor observations at the time of
        submission and undergo basic moderation before publication. Listings
        without verified venue photography may display clearly labeled sample
        ambiance images as visual placeholders until a real cafe photo is
        submitted.
      </p>
    ),
  },
  {
    id: "corrections-and-contact",
    heading: "7. Corrections, closures, and takedown requests",
    content: (
      <p>
        If you own or manage a listed cafe and notice outdated hours, incorrect
        specs, or wish to request an update or removal, please submit a
        correction via{" "}
        <Link
          href="/suggest"
          className="font-semibold text-caramel-ink underline-offset-2 hover:underline dark:text-amber-400"
        >
          Suggest a cafe
        </Link>{" "}
        or email{" "}
        <a
          href="mailto:contact@kapewhere.ph"
          className="font-semibold text-caramel-ink underline-offset-2 hover:underline dark:text-amber-400"
        >
          contact@kapewhere.ph
        </a>
        .
      </p>
    ),
  },
];

export default function DisclaimerPage() {
  return (
    <LegalDocumentLayout
      activePath="/disclaimer"
      title="Disclaimer"
      subtitle="Clear boundaries on cafe accuracy, OpenStreetMap pins, straight-line distance estimates, and external navigation."
      effectiveDate="December 9, 2026"
      badgeText="Philippines · Informational Notice"
      summaryPoints={SUMMARY_POINTS}
      sections={SECTIONS}
    />
  );
}
