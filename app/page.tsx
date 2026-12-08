import { Suspense } from "react";
import { loadVisitorStats } from "@/lib/visitor-stats";
import { VisitorStatsCard, VisitorStatsLine, VisitorStatsPlaceholder } from "@/components/VisitorStatsLine";
import { getFeedPage } from "@/lib/feed";
import { parseFeedParams, type FeedTab, type TopRange } from "@/lib/feed-types";
import { FeedList } from "@/components/FeedList";
import { FeedNav } from "@/components/FeedNav";
import { FeedTabs } from "@/components/FeedTabs";
import { FeedSkeleton } from "@/components/Skeletons";

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    // data-wide: the layout gives this page its full width (feed + side card).
    <div data-wide className="lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-14 xl:gap-20">
      <div className="min-w-0">
        {/* Phones and tablets: the numbers on one line (wide screens: the side card). */}
        <div className="mb-5 lg:hidden">
          <Suspense fallback={<VisitorStatsPlaceholder />}>
            <VisitorStats variant="line" />
          </Suspense>
        </div>

        <section aria-labelledby="feed-heading">
          <p className="font-serif text-primary italic">What people are talking about</p>
          {/* The page's main heading (the tagline lives in the header). */}
          <h1 id="feed-heading" className="mt-0.5 mb-3 font-serif text-[1.75rem] leading-tight font-medium tracking-tight text-navy sm:mb-4 sm:text-3xl">
            The conversation
          </h1>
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
        </section>
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-24">
          <Suspense fallback={null}>
            <VisitorStats variant="card" />
          </Suspense>
        </div>
      </aside>
    </div>
  );
}

async function VisitorStats({ variant }: { variant: "line" | "card" }) {
  const stats = await loadVisitorStats(); // cached ~30 s on the server
  if (!stats) return variant === "line" ? <VisitorStatsPlaceholder /> : null;
  return variant === "line" ? <VisitorStatsLine initial={stats} /> : <VisitorStatsCard initial={stats} />;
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
