"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { feedHref, parseFeedParams, type FeedTab, type TopRange } from "@/lib/feed-types";
import { useFeedNav } from "./FeedNav";
import { ScribbleLine } from "./Scribble";
import { FlameIcon, SparkIcon, TrophyIcon } from "./icons";

const TABS: { id: FeedTab; label: string; Icon: typeof SparkIcon }[] = [
  { id: "latest", label: "Latest", Icon: SparkIcon },
  { id: "trending", label: "Trending", Icon: FlameIcon },
  { id: "top", label: "Top", Icon: TrophyIcon },
];

const RANGES: { id: TopRange; label: string }[] = [
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "all", label: "All time" },
];

export function FeedTabs({ active: current, range: currentRange }: { active: FeedTab | null; range?: TopRange }) {
  const nav = useFeedNav();
  // While a switch is loading, show the clicked tab/range as selected already.
  const pendingParams = nav?.target
    ? parseFeedParams(Object.fromEntries(new URL(nav.target, "http://x").searchParams))
    : null;
  const active = pendingParams?.tab ?? current;
  const range = pendingParams ? pendingParams.range : currentRange;

  // Plain clicks go through the transition; modified clicks (new tab) stay native.
  const onClick = (href: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!nav || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    nav.go(href);
  };

  return (
    <div className="mb-6 space-y-4">
      <nav aria-label="Feed" className="grid grid-cols-3 border-b border-line">
        {TABS.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <Link
              key={id}
              href={feedHref(id, range)}
              onClick={onClick(feedHref(id, range))}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex min-h-12 items-center justify-center gap-1.5 rounded-t-lg text-[0.95rem] transition ${
                isActive ? "font-semibold text-navy" : "font-medium text-ink-soft hover:text-navy"
              }`}
            >
              <Icon size={17} />
              {label}
              {/* The current tab: the hand-drawn orange underline. */}
              {isActive && <ScribbleLine className="absolute right-[18%] -bottom-[3px] left-[18%] h-2" />}
            </Link>
          );
        })}
      </nav>

      {active === "top" && (
        <nav aria-label="Time range" className="flex flex-wrap gap-2">
          {RANGES.map(({ id, label }) => {
            const isActive = (range ?? "week") === id;
            return (
              <Link
                key={id}
                href={feedHref("top", id)}
                onClick={onClick(feedHref("top", id))}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-medium transition active:scale-95 ${
                  isActive
                    ? "border-navy bg-navy text-paper"
                    : "border-line bg-card text-ink-soft hover:border-navy/40 hover:text-navy"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
