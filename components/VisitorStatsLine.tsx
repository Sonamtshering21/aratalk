"use client";

import { useSyncExternalStore } from "react";
import { formatCount } from "@/lib/format";
import { getLiveStats, subscribeLiveStats } from "@/lib/stats-store";
import type { VisitorStats } from "@/lib/visitor-stats";
import { ChatIcon } from "./icons";

/** The numbers to show: live from the heartbeat once it answers, else the page's. */
function useVisitorNumbers(initial: VisitorStats) {
  const live = useSyncExternalStore(subscribeLiveStats, getLiveStats, () => null);
  const stats = live ?? initial;
  // You are reading too, even before your first heartbeat is counted.
  const reading = Math.max(1, stats.readingNow);
  const month = Math.max(reading, stats.visitorsThisMonth);
  const allTime = Math.max(month, stats.visitorsAllTime ?? 0);
  return { reading, month, allTime };
}

/**
 * "🟢 12 reading now · 👀 1.2K this month · 🌏 3.4K all time", updated by the
 * heartbeat. One line at every width: phones under 400px get shorter labels.
 */
export function VisitorStatsLine({ initial }: { initial: VisitorStats }) {
  const { reading, month, allTime } = useVisitorNumbers(initial);

  return (
    <p className="flex items-center gap-1.5 overflow-hidden text-xs font-medium whitespace-nowrap text-ink-soft max-[359px]:gap-1 max-[359px]:text-[11px]">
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
        <span className="font-semibold text-navy tabular-nums">{formatCount(count)}</span>{" "}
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
  return <p aria-hidden="true" className="h-4 text-xs max-[359px]:text-[11px]" />;
}

/**
 * Wide screens: the same three numbers as a card, each count in a small
 * circle with italic numerals, joined like steps.
 */
export function VisitorStatsCard({ initial }: { initial: VisitorStats }) {
  const numbers = useVisitorNumbers(initial);
  const rows = [
    { icon: "🟢", count: numbers.reading, title: "Reading now", note: "Here in the last few minutes" },
    { icon: "👀", count: numbers.month, title: "This month", note: "Different visitors since the 1st" },
    { icon: "🌏", count: numbers.allTime, title: "All time", note: "Everyone who has pulled up a seat" },
  ];

  return (
    <section aria-labelledby="stats-heading" className="relative">
      {/* The sheet of paper behind the card. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 translate-x-2.5 translate-y-3 rotate-[1.5deg] rounded-2xl border border-line bg-sheet"
      />
      <div className="relative rounded-2xl border border-line bg-card p-7 shadow-[0_18px_40px_-28px_rgb(27_42_65/0.35)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-serif text-[0.95rem] text-ink-soft italic">Right now at AraTalk</p>
            <h2 id="stats-heading" className="mt-1 font-serif text-2xl font-medium text-navy">
              Around the fire
            </h2>
          </div>
          <span className="text-primary" aria-hidden="true">
            <ChatIcon size={24} />
          </span>
        </div>

        <ol className="mt-5 border-t border-line pt-6">
          {rows.map((row, i) => {
            const last = i === rows.length - 1;
            return (
              <li key={row.title} className="relative flex gap-4 pb-6 last:pb-0">
                {/* Dotted line joining the circles. */}
                {!last && (
                  <span
                    aria-hidden="true"
                    className="absolute top-12 bottom-1 left-[1.375rem] border-l border-dashed border-line"
                  />
                )}
                <span
                  className={`grid h-11 min-w-11 shrink-0 place-items-center rounded-full border px-1.5 font-serif text-[0.95rem] italic tabular-nums ${
                    last ? "border-navy bg-navy text-paper" : "border-line bg-card text-primary"
                  }`}
                >
                  {formatCount(row.count)}
                </span>
                <span className="min-w-0 pt-0.5">
                  <span className="flex items-center gap-1.5 font-medium text-navy">
                    <span aria-hidden="true" className="inline-block w-[1.2em] text-center text-sm leading-none">
                      {row.icon}
                    </span>
                    {row.title}
                  </span>
                  <span className="mt-0.5 block text-sm text-ink-soft">{row.note}</span>
                </span>
              </li>
            );
          })}
        </ol>

        <div className="mt-6 border-t border-dashed border-line pt-5">
          <p className="font-medium text-navy">Only counts, never names.</p>
          <p className="mt-1 text-sm text-ink-soft">Bots don&apos;t count. Updated about once a minute.</p>
        </div>
      </div>
    </section>
  );
}
