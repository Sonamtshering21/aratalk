"use client";

import { useSyncExternalStore } from "react";
import { formatCount } from "@/lib/format";
import { getLiveStats, subscribeLiveStats } from "@/lib/stats-store";
import type { VisitorStats } from "@/lib/visitor-stats";

/** "● 12 reading now · 1.2K visitors this month", updated by the heartbeat. */
export function VisitorStatsLine({ initial }: { initial: VisitorStats }) {
  const live = useSyncExternalStore(subscribeLiveStats, getLiveStats, () => null);
  const stats = live ?? initial;
  // You are reading too, even before your first heartbeat is counted.
  const reading = Math.max(1, stats.readingNow);
  const visitors = Math.max(reading, stats.visitorsThisMonth);

  return (
    <p className="mt-3 flex h-5 items-center gap-2 overflow-hidden text-[0.8125rem] whitespace-nowrap text-ink-soft max-[359px]:text-xs">
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-live" />
      <span>
        <span className="font-semibold text-ink tabular-nums">{formatCount(reading)}</span> reading
        now
      </span>
      <span aria-hidden="true" className="text-ink-soft/50">
        |
      </span>
      <span>
        <span className="font-semibold text-ink tabular-nums">{formatCount(visitors)}</span>{" "}
        {visitors === 1 ? "visitor" : "visitors"} this month
      </span>
    </p>
  );
}

/** Same height while the numbers load, so nothing jumps. */
export function VisitorStatsPlaceholder() {
  return <p aria-hidden="true" className="mt-3 h-5" />;
}
