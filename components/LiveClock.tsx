"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

function formatIstClock(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map = new Map(parts.map((p) => [p.type, p.value]));
  return `${map.get("day")}-${map.get("month")}-${map.get("year")} ${map.get("hour")}:${map.get("minute")}:${map.get("second")}`;
}

/**
 * Isolated leaf clock component so the 1-second timer never triggers parent re-renders.
 */
export function LiveClock() {
  const [clockText, setClockText] = useState<string>("");

  useEffect(() => {
    setClockText(formatIstClock(new Date()));
    const timer = setInterval(() => {
      setClockText(formatIstClock(new Date()));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      suppressHydrationWarning
      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-100"
    >
      <Clock className="h-3.5 w-3.5 text-[#ff4d47]" />
      <span>{clockText || "--"}</span>
    </div>
  );
}
