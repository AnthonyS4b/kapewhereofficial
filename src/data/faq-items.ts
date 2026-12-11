export type FaqCategory =
  | "Map & Routes"
  | "Work Score & Budgets"
  | "Accounts & Privacy"
  | "Contributing";

export interface FaqItem {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
  actionHref?: string;
  actionLabel?: string;
  featured?: boolean;
}

export const FAQ_CATEGORIES: readonly FaqCategory[] = [
  "Map & Routes",
  "Work Score & Budgets",
  "Accounts & Privacy",
  "Contributing",
];

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "browse-without-account",
    category: "Accounts & Privacy",
    question: "Do I need an account to use the map and check cafes?",
    answer:
      "No. You can search districts across the Philippines, toggle Open now, filter by Wi-Fi speed or outlets, inspect 3-hour cost estimates, and open Google Maps directions completely free without signing in. A Google account is only needed when you want to sync saved cafes across devices or submit cafe updates for review.",
    actionHref: "/explore",
    actionLabel: "Launch live map",
    featured: true,
  },
  {
    id: "work-rated-vs-osm",
    category: "Map & Routes",
    question:
      "What is the difference between dark Work-rated pins and cream OpenStreetMap pins?",
    answer:
      "Dark espresso pins are curated work-rated listings with verified details such as Wi-Fi Mbps, power outlet coverage, noise level, laptop policy, and 3-hour stay budgets. Cream pins come live from OpenStreetMap around the area you are viewing so you get nationwide coverage even in neighborhoods without curated spots yet. Any OpenStreetMap pin can be upgraded by submitting its work specs.",
    actionHref: "/suggest",
    actionLabel: "Upgrade a listing",
    featured: true,
  },
  {
    id: "open-now-manila-time",
    category: "Map & Routes",
    question: "How does \"Open now\" handle late-night and 24-hour cafes?",
    answer:
      "Every curated schedule and OpenStreetMap opening_hours string is evaluated directly against Asia/Manila (UTC+8) local time, regardless of your device's clock or timezone. Midnight crossovers (such as 10:00–02:00 next day), closed weekdays, and 24/7 spots are checked automatically before a pin is marked open.",
    actionHref: "/explore?openNow=1",
    actionLabel: "See cafes open right now",
    featured: true,
  },
  {
    id: "work-score-calculation",
    category: "Work Score & Budgets",
    question: "How is the 5-point Work Score calculated?",
    answer:
      "Work-rated cafes are scored out of 100 points across six practical study and remote-work factors, then divided by 20: Wi-Fi speed (25 pts), Power outlets (25 pts), Ambient noise (20 pts), Laptop policy (15 pts), Stay time limit (10 pts), and Minimum spend value (5 pts). A cafe cannot buy a higher score or sponsor placement.",
    actionHref: "/about",
    actionLabel: "View the full rubric",
    featured: true,
  },
  {
    id: "three-hour-stay-budget",
    category: "Work Score & Budgets",
    question: "What does the 3-hour stay budget (~₱) represent?",
    answer:
      "Instead of showing only a single espresso price, KapeWhere estimates what you will realistically spend for a typical three-hour work or study session, factoring in drink prices and any posted minimum spend rules. This helps students and freelancers avoid surprise extra-order fees mid-session.",
    actionHref: "/cafes",
    actionLabel: "Compare cafe budgets",
    featured: true,
  },
  {
    id: "why-work-filters-hide-osm",
    category: "Map & Routes",
    question:
      "Why do OpenStreetMap pins disappear when I filter by Fast Wi-Fi or Power outlets?",
    answer:
      "Most general OpenStreetMap entries do not include verified Mbps speeds, outlet coverage, or stay-limit tags. Rather than guessing and sending you to a table with no sockets, KapeWhere applies work-attribute filters only to verified work-rated listings.",
  },
  {
    id: "routing-and-gps-accuracy",
    category: "Map & Routes",
    question: "How do directions and distance estimates work?",
    answer:
      "KapeWhere estimates straight-line distance and rough walk or drive times in-browser using your optional GPS location, alongside curated commute notes (landmarks, floors, and transit exits). When you tap Directions or Open in Google Maps, turn-by-turn navigation hands off directly to Google Maps for live Philippine traffic and street routing.",
  },
  {
    id: "no-spots-in-district",
    category: "Map & Routes",
    question:
      "What if my neighborhood shows few or no coffee shops on the map?",
    answer:
      "Try expanding the search radius selector from 2 km to 5 km or 10 km, or drag the map plate to a nearby commercial avenue and tap Search this area. If a real local shop is missing from both OpenStreetMap and our curated directory, you can submit it in under two minutes.",
    actionHref: "/suggest",
    actionLabel: "Suggest a missing cafe",
  },
  {
    id: "location-privacy-cookies",
    category: "Accounts & Privacy",
    question: "Does KapeWhere store my live location or track browsing?",
    answer:
      "No third-party ad trackers are loaded. Essential cookies keep your sign-in session working and remember your cookie preferences. Optional preference storage remembers your last selected radius or map view only when permitted, and GPS coordinates never create a movement history.",
    actionHref: "/cookies",
    actionLabel: "Read cookies & privacy",
  },
  {
    id: "offline-pwa-support",
    category: "Map & Routes",
    question: "Can I install KapeWhere on my phone like an app?",
    answer:
      "Yes. KapeWhere is a Progressive Web App (PWA) built with offline page support. On iOS Safari tap Share -> Add to Home Screen, or on Android Chrome tap Install app in the menu or follow the install banner when shown.",
  },
  {
    id: "submit-update-moderation",
    category: "Contributing",
    question: "How do cafe suggestions and spec corrections get reviewed?",
    answer:
      "Every submission through Suggest a cafe goes into a moderation queue where opening hours, coordinates, outlet claims, and Wi-Fi speeds are verified before going live. Signed-in contributors can check submission status (pending, approved, or needs revision) directly on My Account.",
    actionHref: "/me",
    actionLabel: "Track my submissions",
  },
  {
    id: "report-closed-or-wrong-hours",
    category: "Contributing",
    question:
      "I visited a cafe and the hours, Wi-Fi, or outlet info had changed. How do I update it?",
    answer:
      "Open the cafe card and select Add specs or visit Suggest a cafe prefilled with that listing's details. Submitting updated opening hours, current drink prices, or a closure notice helps prevent the next student or remote worker from making a wasted commute.",
    actionHref: "/suggest",
    actionLabel: "Submit a correction",
  },
];
