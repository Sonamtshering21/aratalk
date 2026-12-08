import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/EmptyState";
import { PageHeading } from "@/components/PageHeading";
import { NotificationList } from "@/components/NotificationList";
import { readIdentityHash } from "@/lib/identity";
import { getNotificationsPage } from "@/lib/notifications";

export const metadata: Metadata = {
  title: "Notifications",
  robots: { index: false, follow: false },
};

const MAX_PAGE = 50;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function NotificationsPage({ searchParams }: PageProps<"/notifications">) {
  return (
    <>
      <PageHeading eyebrow="While you were away" title="Notifications" />
      <Suspense fallback={<p className="text-ink-soft" role="status">Loading…</p>}>
        {searchParams.then((sp) => {
          const n = Number.parseInt(first(sp.page) ?? "1", 10);
          return <List page={Number.isFinite(n) ? Math.min(Math.max(n, 1), MAX_PAGE) : 1} />;
        })}
      </Suspense>
    </>
  );
}

async function List({ page }: { page: number }) {
  await connection(); // request time: reads this browser's cookie and the clock
  const me = await readIdentityHash();
  const data = me ? await getNotificationsPage(me, page) : null;

  if (!data || (data.items.length === 0 && page === 1)) {
    return (
      <EmptyState emoji="🔔" title="No notifications yet">
        <p>When someone comments on, replies to or likes what you wrote, you&apos;ll see it here.</p>
      </EmptyState>
    );
  }

  return (
    <>
      <NotificationList key={page} items={data.items} unread={data.unread} now={data.readAt} />
      <nav aria-label="More notifications" className="mt-6 flex justify-between gap-3">
        {page > 1 ? (
          <Link
            href={page === 2 ? "/notifications" : `/notifications?page=${page - 1}`}
            className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-navy underline decoration-navy/30 underline-offset-[6px] transition hover:decoration-highlight"
          >
            ← Newer
          </Link>
        ) : (
          <span />
        )}
        {data.hasMore && page < MAX_PAGE && (
          <Link
            href={`/notifications?page=${page + 1}`}
            className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-navy underline decoration-navy/30 underline-offset-[6px] transition hover:decoration-highlight"
          >
            Older →
          </Link>
        )}
      </nav>
    </>
  );
}
