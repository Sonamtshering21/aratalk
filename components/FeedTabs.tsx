"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { feedHref, parseFeedParams, type FeedTab, type TopRange } from "@/lib/feed-types";
import { useFeedNav } from "./FeedNav";

const TABS: { id: FeedTab; label: string }[] = [
  { id: "latest", label: "Latest" },
  { id: "trending", label: "Trending" },
  { id: "top", label: "Top" },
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
    <div className="mb-1">
      <nav aria-label="Feed" className="flex gap-6 border-b border-rule">
        {TABS.map(({ id, label }) => {
          const isActive = active === id;
          return (
            <Link
              key={id}
              href={feedHref(id, range)}
              onClick={onClick(feedHref(id, range))}
              aria-current={isActive ? "page" : undefined}
              className={`relative -mb-px flex min-h-11 items-center border-b-2 text-[0.9375rem] transition-colors ${
                isActive
                  ? "border-gold font-semibold text-espresso"
                  : "border-transparent text-ink-soft hover:border-espresso/25 hover:text-espresso active:text-ink"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>

      {active === "top" && (
        <nav aria-label="Time range" className="flex flex-wrap items-center gap-x-1 text-sm">
          {RANGES.map(({ id, label }, i) => {
            const isActive = (range ?? "week") === id;
            return (
              <span key={id} className="flex items-center gap-x-1">
                {i > 0 && (
                  <span aria-hidden="true" className="text-ink-soft/50">
                    ·
                  </span>
                )}
                <Link
                  href={feedHref("top", id)}
                  onClick={onClick(feedHref("top", id))}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center rounded-[4px] px-1.5 transition-colors ${
                    isActive
                      ? "font-semibold text-gold-deep underline decoration-gold decoration-2 underline-offset-[6px]"
                      : "text-ink-soft hover:text-espresso"
                  }`}
                >
                  {label}
                </Link>
              </span>
            );
          })}
        </nav>
      )}
    </div>
  );
}
