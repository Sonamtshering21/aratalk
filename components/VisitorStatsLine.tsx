"use client";

import { useSyncExternalStore } from "react";
import { formatCount } from "@/lib/format";
import { getLiveStats, subscribeLiveStats } from "@/lib/stats-store";
import type { VisitorStats } from "@/lib/visitor-stats";

/**
 * "🟢 12 reading now · 👀 1.2K this month · 🌏 3.4K all time", updated by the
 * heartbeat. One line at every width: phones under 400px get shorter labels.
 */
export function VisitorStatsLine({ initial }: { initial: VisitorStats }) {
  const live = useSyncExternalStore(subscribeLiveStats, getLiveStats, () => null);
  const stats = live ?? initial;
  // You are reading too, even before your first heartbeat is counted.
  const reading = Math.max(1, stats.readingNow);
  const month = Math.max(reading, stats.visitorsThisMonth);
  const allTime = Math.max(month, stats.visitorsAllTime ?? 0);

  return (
    <p className="mb-4 flex items-center gap-1.5 overflow-hidden text-xs font-semibold whitespace-nowrap text-ink-soft max-[359px]:gap-1 max-[359px]:text-[11px]">
      <Stat icon="🟢" count={reading} label="reading now" short="reading" />
      <Dot />
      <Stat icon="👀" count={month} label="this month" short="this month" />
      <Dot />
      <Stat icon="🌏" count={allTime} label="all time" short="total" />
    </p>
  );
}

function Stat({ icon, count, label, short }: { icon: string; count: number; label: string; short: string }) {
  return (
    <span className="flex items-center gap-1">
      {/* Every icon in the same box, so they share size and baseline. */}
      <span aria-hidden="true" className="inline-block w-[1.2em] text-center leading-none">
        {icon}
      </span>
      <span>
        <span className="tabular-nums">{formatCount(count)}</span>{" "}
        {/* Only one label is displayed (and read by screen readers) at a time. */}
        <span className="min-[400px]:hidden">{short}</span>
        <span className="max-[400px]:hidden">{label}</span>
      </span>
    </span>
  );
}

function Dot() {
  return <span aria-hidden="true">·</span>;
}

/** Same height while the numbers load, so nothing jumps. */
export function VisitorStatsPlaceholder() {
  return <p aria-hidden="true" className="mb-4 h-4 text-xs max-[359px]:text-[11px]" />;
}
