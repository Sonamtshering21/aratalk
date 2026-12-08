"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type MouseEvent } from "react";
import { markAllNotificationsRead, markNotificationRead } from "@/app/actions";
import { setUnreadCount } from "@/lib/notification-store";
import type { NotificationItem } from "@/lib/notification-types";
import { timeAgo } from "@/lib/time";

function headline(n: NotificationItem): { who: string; what: string } {
  const many = n.count > 1;
  switch (n.type) {
    case "COMMENT":
      return { who: n.actor, what: "commented on your post" };
    case "REPLY":
      return { who: n.actor, what: "replied to your comment on" };
    case "POST_LIKE":
      return { who: many ? `${n.count} people` : n.actor, what: "liked your post" };
    case "COMMENT_LIKE":
      return { who: many ? `${n.count} people` : n.actor, what: "liked your comment on" };
  }
}

/** The notifications list: opening an item marks it read, then goes to it. */
export function NotificationList({
  items,
  unread: initialUnread,
  now,
}: {
  items: NotificationItem[];
  unread: number;
  now: number;
}) {
  const router = useRouter();
  const [readKeys, setReadKeys] = useState<Set<string>>(new Set());
  const [allRead, setAllRead] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // The page was just read on the server: bring the bell up to date.
  useEffect(() => {
    setUnreadCount(initialUnread);
  }, [initialUnread]);

  const isUnread = (n: NotificationItem) => n.unread && !allRead && !readKeys.has(n.key);
  const anyUnread = items.some(isUnread);

  function open(e: MouseEvent<HTMLAnchorElement>, n: NotificationItem) {
    // New tab / modified clicks: just follow the link.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setReadKeys((prev) => new Set(prev).add(n.key));
    startTransition(async () => {
      try {
        if (isUnread(n)) {
          const result = await markNotificationRead(n.key);
          if (result.ok) setUnreadCount(result.unread);
        }
      } catch {
        // Still go to the post; it stays unread.
      }
      router.push(n.href);
    });
  }

  function markAll() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await markAllNotificationsRead();
        if (result.ok) {
          setAllRead(true);
          setUnreadCount(0);
          router.refresh();
        } else {
          setError(result.error);
        }
      } catch {
        setError("Couldn't update. Please try again.");
      }
    });
  }

  return (
    <>
      {anyUnread && (
        <div className="mb-3 flex justify-end">
          <button
            type="button"
            onClick={markAll}
            disabled={pending}
            className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-navy underline decoration-navy/30 underline-offset-[6px] transition hover:decoration-highlight disabled:opacity-60"
          >
            Mark all as read
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mb-3 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <ul className="space-y-4">
        {items.map((n) => {
          const unread = isUnread(n);
          const { who, what } = headline(n);
          return (
            <li key={n.key}>
              <Link
                href={n.href}
                prefetch={false}
                onClick={(e) => open(e, n)}
                className={`flex gap-3 rounded-card border p-4 shadow-card transition hover:shadow-card-hover ${
                  unread ? "border-primary/30 bg-primary-soft" : "border-line bg-card"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-1.5 size-2.5 shrink-0 rounded-full ${unread ? "bg-highlight" : "bg-transparent"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className={`block leading-snug wrap-anywhere ${unread ? "text-ink" : "text-ink-soft"}`}>
                    <span className="font-semibold text-navy">{who}</span> {what}{" "}
                    <span className="font-semibold text-navy">“{n.postTitle}”</span>
                    {unread && <span className="sr-only"> (unread)</span>}
                  </span>
                  {n.snippet && (
                    <span className="mt-1 line-clamp-2 block text-sm wrap-anywhere text-ink-soft">“{n.snippet}”</span>
                  )}
                  <time dateTime={n.at} className="mt-1 block text-xs text-ink-soft">
                    {timeAgo(new Date(n.at), now)}
                  </time>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
