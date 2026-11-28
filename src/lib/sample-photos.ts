export interface CafePhoto {
  src: string;
  alt: string;
  caption: string;
}

export const SAMPLE_CAFE_PHOTOS: CafePhoto[] = [
  {
    src: "/images/cafes/study-table.jpg",
    alt: "Wooden study table by a cafe window with iced latte, laptop, and wall outlets",
    caption: "Window study desk",
  },
  {
    src: "/images/cafes/espresso-bar.jpg",
    alt: "Warm independent coffee shop counter with pour-over gear and pastries",
    caption: "Espresso bar",
  },
  {
    src: "/images/cafes/sunny-corner.jpg",
    alt: "Cushioned cafe bench seating along a wall with plants and afternoon light",
    caption: "Wall seating",
  },
];

export function getSamplePhotosFor(seed: string): CafePhoto[] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const offset = hash % SAMPLE_CAFE_PHOTOS.length;
  return [
    ...SAMPLE_CAFE_PHOTOS.slice(offset),
    ...SAMPLE_CAFE_PHOTOS.slice(0, offset),
  ];
}
