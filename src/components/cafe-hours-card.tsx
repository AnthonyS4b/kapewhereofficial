"use client";

import { useEffect, useState } from "react";
import { BusinessHoursCard } from "@/components/business-hours-card";
import { getCafeSchedule } from "@/lib/nearby";
import type { Cafe } from "@/lib/types";

export function CafeHoursCard({ cafe }: { cafe: Cafe }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setNow(new Date()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return <BusinessHoursCard schedule={getCafeSchedule(cafe, now)} />;
}
