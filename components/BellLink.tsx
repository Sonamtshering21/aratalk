"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { getUnread, subscribeUnread } from "@/lib/notification-store";
import { badgeText } from "@/lib/notification-types";
import { BellIcon } from "./icons";

/**
 * The header bell. Starts from the count read on page load, then follows the
 * count from heartbeats and from marking notifications read.
 */
export function BellLink({ initial }: { initial: number }) {
  const live = useSyncExternalStore(subscribeUnread, getUnread, () => null);
  const count = live ?? initial;
  const label = count > 0 ? `Notifications, ${count} unread` : "Notifications";
  return (
    <Link
      href="/notifications"
      aria-label={label}
      className="relative grid size-11 shrink-0 place-items-center rounded-full text-navy transition hover:bg-paper-deep active:scale-95"
    >
      <BellIcon size={22} />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-highlight px-1 text-[11px] leading-none font-semibold text-on-highlight ring-2 ring-paper tabular-nums"
        >
          {badgeText(count)}
        </span>
      )}
    </Link>
  );
}
