import { Suspense } from "react";
import { loadVisitorStats } from "@/lib/visitor-stats";
import { VisitorStatsLine, VisitorStatsPlaceholder } from "@/components/VisitorStatsLine";
import { getFeedPage } from "@/lib/feed";
import { parseFeedParams, type FeedTab, type TopRange } from "@/lib/feed-types";
import { FeedList } from "@/components/FeedList";
import { FeedNav } from "@/components/FeedNav";
import { FeedTabs } from "@/components/FeedTabs";
import { FeedSkeleton } from "@/components/Skeletons";

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <section className="mb-5">
        <h1 className="font-serif text-[1.75rem] leading-tight font-semibold tracking-[-0.01em] text-espresso sm:text-[2rem]">
          Pull up a seat.
        </h1>
        <p className="mt-1 max-w-[34rem] text-ink-soft">
          No names, no sign-up. Just talk, the way friends do over a cup of Ara.
        </p>
        <Suspense fallback={<VisitorStatsPlaceholder />}>
          <VisitorStats />
        </Suspense>
      </section>

      <Suspense
        fallback={
          <>
            <FeedTabs active={null} />
            <FeedSkeleton />
          </>
        }
      >
        {searchParams.then((sp) => {
          const { tab, range } = parseFeedParams(sp);
          return <Feed tab={tab} range={range} />;
        })}
      </Suspense>
    </>
  );
}

async function VisitorStats() {
  const stats = await loadVisitorStats(); // cached ~30 s on the server
  return stats ? <VisitorStatsLine initial={stats} /> : <VisitorStatsPlaceholder />;
}

async function Feed({ tab, range }: { tab: FeedTab; range: TopRange }) {
  const page = await getFeedPage(tab, range, null);
  return (
    <FeedNav>
      <FeedTabs active={tab} range={range} />
      {/* A refresh brings a new readAt, which resets the scrolled list. */}
      <FeedList key={`${tab}:${range}:${page.readAt}`} tab={tab} range={range} initial={page} />
    </FeedNav>
  );
}
