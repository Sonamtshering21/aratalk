import Link from "next/link";
import { Suspense } from "react";
import { loadVisitorStats } from "@/lib/visitor-stats";
import { VisitorStatsCard, VisitorStatsLine, VisitorStatsPlaceholder } from "@/components/VisitorStatsLine";
import { getFeedPage } from "@/lib/feed";
import { parseFeedParams, type FeedTab, type TopRange } from "@/lib/feed-types";
import { FeedList } from "@/components/FeedList";
import { FeedNav } from "@/components/FeedNav";
import { FeedTabs } from "@/components/FeedTabs";
import { Scribble } from "@/components/Scribble";
import { FeedSkeleton } from "@/components/Skeletons";
import { ArrowRightIcon } from "@/components/icons";

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    // data-wide: the layout gives this page its full width (feed + side card).
    <div data-wide className="lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-14 xl:gap-20">
      <div className="min-w-0">
        <section className="mb-10 sm:mb-14">
          <p className="font-serif text-lg text-primary italic">Pull up a seat. 🍶</p>
          <h1 className="mt-3 font-serif text-[2.6rem] leading-[1.04] font-medium tracking-tight text-navy sm:text-6xl lg:text-[4.25rem]">
            No names.
            <br />
            No shame.
            <br />
            Just <Scribble>talk</Scribble>!
          </h1>
          <p className="mt-6 max-w-xl text-[1.05rem] leading-relaxed text-ink-soft sm:text-lg">
            Share what&apos;s on your mind, like friends chatting over a cup of Ara.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link
              href="/new"
              className="btn-stack inline-flex min-h-12 items-center gap-2.5 rounded-lg bg-primary px-6 font-semibold text-on-primary hover:bg-primary-hover"
            >
              Create Post <ArrowRightIcon size={18} />
            </Link>
            <Link
              href="/?tab=trending"
              className="inline-flex min-h-11 items-center font-medium text-navy underline decoration-navy/30 underline-offset-[6px] transition hover:decoration-highlight"
            >
              See what&apos;s trending
            </Link>
          </div>
          {/* Phones and tablets: the numbers on one line (wide screens: the side card). */}
          <div className="mt-8 lg:hidden">
            <Suspense fallback={<VisitorStatsPlaceholder />}>
              <VisitorStats variant="line" />
            </Suspense>
          </div>
        </section>

        <section aria-labelledby="feed-heading">
          <p className="font-serif text-primary italic">What people are talking about</p>
          <h2 id="feed-heading" className="mt-1 mb-5 font-serif text-3xl font-medium tracking-tight text-navy">
            The conversation
          </h2>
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
        <div className="sticky top-28 pt-2">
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
