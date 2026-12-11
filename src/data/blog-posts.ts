export type BlogCategory = "Field Guides" | "City Routes" | "Product & Data";

export type BlogBlock =
  | { type: "paragraph"; text: string }
  | { type: "subheading"; text: string }
  | { type: "list"; ordered?: boolean; items: readonly string[] }
  | { type: "callout"; title: string; body: string }
  | {
      type: "table";
      caption?: string;
      headers: readonly [string, string, string];
      rows: readonly (readonly [string, string, string])[];
    };

export interface BlogSection {
  id: string;
  heading: string;
  blocks: readonly BlogBlock[];
}

export interface BlogPost {
  slug: string;
  title: string;
  deck: string;
  category: BlogCategory;
  publishedAt: string;
  readMinutes: number;
  author: string;
  authorRole: string;
  image: string;
  imageAlt: string;
  imageCaption: string;
  ctaLabel: string;
  ctaHref: string;
  sections: readonly BlogSection[];
}

export const BLOG_CATEGORIES: readonly ("All" | BlogCategory)[] = [
  "All",
  "Field Guides",
  "City Routes",
  "Product & Data",
] as const;

export const BLOG_POSTS: readonly BlogPost[] = [
  {
    slug: "how-to-judge-a-study-cafe-before-you-commute",
    title: "How to judge a study cafe before you leave the house",
    deck: "Headline Wi-Fi numbers rarely tell the whole story. Here is what actually decides whether a three-hour cafe session works in Metro Manila, Cavite, or Cebu.",
    category: "Field Guides",
    publishedAt: "2026-11-24",
    readMinutes: 5,
    author: "KapeWhere Editorial",
    authorRole: "Field Notes",
    image: "/images/cafes/study-table.jpg",
    imageAlt:
      "Wooden study table beside a sunlit cafe window with an iced latte, laptop, and wall outlets",
    imageCaption:
      "Window counter seating with accessible power outlets and steady natural light.",
    ctaLabel: "Filter work-ready spots",
    ctaHref: "/explore?outlets=1&fastWifi=1",
    sections: [
      {
        id: "beyond-wifi-speed",
        heading: "Why headline Wi-Fi speed is only half the check",
        blocks: [
          {
            type: "paragraph",
            text: "A cafe boasting 100 Mbps on a quiet Tuesday morning can still stall on a Saturday afternoon when twenty laptops join the same consumer router. When checking a spot before commuting, look for two clues together: a measured connection above 25 Mbps and whether the room is built for solo laptop tables rather than fast brunch turnover.",
          },
          {
            type: "paragraph",
            text: "If you are joining video calls or pushing large files, pay attention to ambient noise alongside speed. A lively espresso bar with great fiber is still tough for a two-hour call if the grinder sits three feet from the communal bench.",
          },
        ],
      },
      {
        id: "outlets-and-seating",
        heading: "Outlet placement matters more than outlet count",
        blocks: [
          {
            type: "paragraph",
            text: "Many coffee shops technically have power sockets, but only along one corner bench that fills up within thirty minutes of opening. On KapeWhere, outlet coverage is split into three practical tiers so you know what to expect before ordering:",
          },
          {
            type: "list",
            items: [
              "Most seats: Sockets run along wall benches or under shared tables, so arriving mid-afternoon still works.",
              "Some seats: Outlets exist on one or two walls; bring at least 60% battery or arrive close to opening.",
              "None: Best reserved for offline reading, sketching, or a quick espresso stop.",
            ],
          },
        ],
      },
      {
        id: "three-hour-budget",
        heading: "Calculate the real three-hour stay cost",
        blocks: [
          {
            type: "paragraph",
            text: "Menu prices for a single Americano rarely reflect what a full study block actually costs. Some neighborhood cafes require a second order after two hours or enforce a minimum spend per seat during peak afternoon blocks.",
          },
          {
            type: "callout",
            title: "How KapeWhere estimates a 3-hour stay",
            body: "We take the higher of one average drink or the cafe's minimum spend, then add half an average drink to account for a pastry or refill. That gives a realistic budget rather than an optimistic single-cup price.",
          },
        ],
      },
      {
        id: "pre-trip-checklist",
        heading: "A quick four-step check before commuting",
        blocks: [
          {
            type: "list",
            ordered: true,
            items: [
              "Verify live Manila opening hours, especially if you plan to stay past 9:00 PM.",
              "Check walking distance from your nearest LRT, MRT, or jeepney drop-off.",
              "Filter for outlets and quiet or moderate noise if you need deep focus.",
              "Save two backup spots in the same corridor in case the first room is full.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "why-manila-opening-hours-break-after-midnight",
    title: "Why cafe opening hours break after midnight in the Philippines",
    deck: "Late-night study cafes often wrap past 12:00 AM or close on Mondays. Here is how live Asia/Manila schedule parsing avoids the rolled-down shutter.",
    category: "Product & Data",
    publishedAt: "2026-11-18",
    readMinutes: 4,
    author: "KapeWhere Engineering",
    authorRole: "Schedule Engine",
    image: "/images/cafes/espresso-bar.jpg",
    imageAlt:
      "Warm independent coffee bar counter with pour-over equipment and pastries",
    imageCaption:
      "Evening espresso service in Metro Manila often runs past midnight on Fridays and Saturdays.",
    ctaLabel: "See cafes open right now",
    ctaHref: "/explore?openNow=1",
    sections: [
      {
        id: "midnight-wrap",
        heading: "The midnight wrap problem",
        blocks: [
          {
            type: "paragraph",
            text: "Student-friendly cafes around Katipunan, Taft, and España frequently open at 10:00 AM and close at 2:00 AM the next morning. Simple string checks that compare opening and closing minutes on the same calendar day break as soon as the closing clock resets to 00:00.",
          },
          {
            type: "paragraph",
            text: "To handle late-night sessions cleanly, KapeWhere evaluates every schedule against Asia/Manila time and checks both today's window and yesterday's spillover window after midnight. If a shop opens Friday at 10:00 and closes at 02:00, checking at 12:45 AM Saturday still marks it Open.",
          },
        ],
      },
      {
        id: "osm-opening-hours",
        heading: "Reading OpenStreetMap opening_hours tags",
        blocks: [
          {
            type: "paragraph",
            text: "Neighborhood pins pulled from OpenStreetMap vary widely in how contributors record schedules. Some list clean 24-hour ranges, while others combine weekday rules, closed Mondays, or 24/7 tags.",
          },
          {
            type: "table",
            caption: "Common OpenStreetMap schedule tags and how KapeWhere reads them",
            headers: ["Tag pattern", "What it means", "Status shown"],
            rows: [
              ["24/7", "Open continuously", "Open 24 hours"],
              ["Mo-Fr 08:00-22:00; Sa-Su 09:00-23:00", "Split weekday/weekend hours", "Live Open or Closed"],
              ["Tu-Su 10:00-02:00", "Closed Mondays, overnight close", "Evaluated across midnight"],
            ],
          },
        ],
      },
      {
        id: "keeping-hours-fresh",
        heading: "Why community edits still matter",
        blocks: [
          {
            type: "paragraph",
            text: "Independent coffee shops shift hours around exam weeks, holidays, and staffing changes faster than any public map database updates. Whenever a cafe closes earlier than listed, anyone signed in with Google can submit a quick schedule fix on the Suggest page for moderator review.",
          },
        ],
      },
    ],
  },
  {
    slug: "walking-vs-driving-across-metro-coffee-corridors",
    title: "Walking vs. driving across Philippine coffee corridors",
    deck: "A spot 500 meters away in Salcedo or Katipunan can take four minutes on foot or eighteen minutes in one-way traffic. Compare both before calling a ride.",
    category: "City Routes",
    publishedAt: "2026-11-10",
    readMinutes: 4,
    author: "KapeWhere Editorial",
    authorRole: "Transit & Maps",
    image: "/images/cafes/sunny-corner.jpg",
    imageAlt:
      "Cushioned bench seating along a bright cafe wall with plants and afternoon sunlight",
    imageCaption:
      "Side-street coffee shops tucked a block off major avenues are often fastest to reach on foot.",
    ctaLabel: "Explore the live map",
    ctaHref: "/explore",
    sections: [
      {
        id: "straight-line-trap",
        heading: "Why straight-line distance misleads commuters",
        blocks: [
          {
            type: "paragraph",
            text: "Seeing 450 m on a cafe card feels close until a fenced subdivision, highway footbridge, or divided avenue turns that short hop into a fifteen-minute detour. Conversely, dense grids like Legaspi Village and BGC High Street often have pedestrian walkways that beat cars stuck behind one-way turns.",
          },
        ],
      },
      {
        id: "valhalla-profiles",
        heading: "Checking distance before switching to Google Maps",
        blocks: [
          {
            type: "paragraph",
            text: "Inside each cafe page, KapeWhere pairs straight-line distance estimates with local commute notes so you know whether a spot sits right across the street or across a major highway. When you are ready to head out, one tap hands off directly to Google Maps for live traffic and street routing.",
          },
          {
            type: "callout",
            title: "Tip for rain-season commutes",
            body: "Read the cafe commute note before opening Google Maps. Knowing which building entrance, footbridge, or side street to take on EDSA, Taft, or Aguinaldo Highway saves awkward U-turns and soaked walks.",
          },
        ],
      },
      {
        id: "six-starter-corridors",
        heading: "Six corridors worth bookmarking",
        blocks: [
          {
            type: "paragraph",
            text: "If you are exploring outside your usual neighborhood, start from one of KapeWhere's six built-in hubs: Makati CBD, BGC Taguig, Katipunan / QC, Taft / Manila, Dasmariñas, or Cebu IT Park. Each loads live OpenStreetMap pins within a 5 km radius so you can inspect cluster density immediately.",
          },
        ],
      },
    ],
  },
  {
    slug: "how-kapewhere-scores-work-friendly-cafes",
    title: "What actually goes into a 5-point KapeWhere Work Score",
    deck: "No sponsored rankings and no vague star averages. Every curated score breaks down into 100 transparent points across six practical criteria.",
    category: "Product & Data",
    publishedAt: "2026-11-02",
    readMinutes: 5,
    author: "KapeWhere Editorial",
    authorRole: "Scoring Methodology",
    image: "/images/cafes/study-table.jpg",
    imageAlt:
      "Quiet cafe desk with natural light, laptop setup, and coffee glass",
    imageCaption:
      "Every curated cafe score links directly to observable traits like outlet reach and minimum spend.",
    ctaLabel: "Read the full rubric",
    ctaHref: "/about",
    sections: [
      {
        id: "why-stars-fail",
        heading: "Why five-star review averages fail remote workers",
        blocks: [
          {
            type: "paragraph",
            text: "A neighborhood bakery can earn 4.9 stars for croissants and latte art while offering zero outlets, unstable Wi-Fi, and a strict 45-minute table cap. General ratings measure hospitality and drinks, not whether a place supports three hours of focused writing or coding.",
          },
        ],
      },
      {
        id: "the-100-point-rubric",
        heading: "Inside the 100-point rubric",
        blocks: [
          {
            type: "paragraph",
            text: "KapeWhere weights the factors people actually hit roadblocks on: connectivity and power first (50 points combined), followed by environment, rules, and stay value.",
          },
          {
            type: "table",
            caption: "Work Score point distribution (total divided by 20 for a 0–5 score)",
            headers: ["Factor", "Max weight", "What earns full points"],
            rows: [
              ["Wi-Fi speed", "25 pts", "100+ Mbps measured (22 pts for 50+ Mbps, 18 pts for 25+ Mbps)"],
              ["Power outlets", "25 pts", "Sockets accessible at most tables (14 pts for some seats)"],
              ["Ambient noise", "20 pts", "Quiet room (14 pts for moderate, 5 pts for lively)"],
              ["Laptop policy", "15 pts", "Laptops explicitly welcomed without restrictions"],
              ["Time limit & value", "15 pts", "No stay cap (10 pts) plus no minimum spend (5 pts)"],
            ],
          },
        ],
      },
      {
        id: "reading-tradeoffs",
        heading: "A 3.8 spot is still great for the right session",
        blocks: [
          {
            type: "paragraph",
            text: "The score is meant to surface trade-offs, not crown one perfect cafe. A lively 3.7 cafe with great coffee and fast Wi-Fi might be ideal for pair programming or catching up on emails, whereas a 4.7 quiet study spot earns its score when you need four uninterrupted hours before an exam.",
          },
        ],
      },
    ],
  },
  {
    slug: "upgrading-an-openstreetmap-pin-with-work-specs",
    title: "How one visit note upgrades an OpenStreetMap cafe pin",
    deck: "Live OpenStreetMap pins keep neighborhoods full from day one. Here is how community suggestions turn a basic map pin into a full work-rated listing.",
    category: "Field Guides",
    publishedAt: "2026-10-25",
    readMinutes: 3,
    author: "KapeWhere Community",
    authorRole: "Contributor Guide",
    image: "/images/cafes/sunny-corner.jpg",
    imageAlt:
      "Sunlit neighborhood cafe interior with wooden tables and indoor plants",
    imageCaption:
      "One quick note about outlets, Wi-Fi speed, and closing time helps the next person decide.",
    ctaLabel: "Suggest a cafe or edit",
    ctaHref: "/suggest",
    sections: [
      {
        id: "two-pin-layers",
        heading: "Why KapeWhere shows two types of pins",
        blocks: [
          {
            type: "paragraph",
            text: "Starting a cafe directory from scratch leaves most cities outside central business districts blank. Combining curated work-rated listings with live OpenStreetMap coffee shops ensures that whether you open the map in Makati, Dasmariñas, or Cebu, nearby spots appear immediately.",
          },
        ],
      },
      {
        id: "what-to-check-on-a-visit",
        heading: "What to note during your next coffee run",
        blocks: [
          {
            type: "paragraph",
            text: "Whenever you click Add specs on any OpenStreetMap pin in Explore or All Cafés, KapeWhere pre-fills the cafe name, address, and exact coordinates automatically. You only need to add what you observed:",
          },
          {
            type: "list",
            items: [
              "Run a quick speed test or note if Wi-Fi is stable enough for calls.",
              "Glance around the walls to see whether most tables or only a few have sockets.",
              "Snap or link a photo of the menu board or posted store hours if they differ from the map.",
            ],
          },
        ],
      },
    ],
  },
] as const;

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}

export function formatBlogDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00+08:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
