import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "KapeWhere — Find the right cafe before you go",
    short_name: "KapeWhere",
    description:
      "Live Philippine cafe hours, room vibe, Wi-Fi, outlets, photos, and local neighborhood details.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#faf7f2",
    theme_color: "#231a12",
    lang: "en-PH",
    dir: "ltr",
    categories: ["food", "travel", "lifestyle"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Explore the cafe map",
        short_name: "Explore",
        description: "See cafes around you on the live map.",
        url: "/explore",
        icons: [
          {
            src: "/icons/shortcut-96.png",
            sizes: "96x96",
            type: "image/png",
          },
        ],
      },
      {
        name: "Browse all cafes",
        short_name: "All Cafés",
        description: "Browse KapeWhere's cafe directory by district.",
        url: "/cafes",
        icons: [
          {
            src: "/icons/shortcut-96.png",
            sizes: "96x96",
            type: "image/png",
          },
        ],
      },
      {
        name: "Suggest a cafe",
        short_name: "Suggest",
        description: "Send a new cafe or a schedule correction.",
        url: "/suggest",
        icons: [
          {
            src: "/icons/shortcut-96.png",
            sizes: "96x96",
            type: "image/png",
          },
        ],
      },
    ],
  };
}
