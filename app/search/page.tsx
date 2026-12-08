import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/EmptyState";
import { PageHeading } from "@/components/PageHeading";
import { SearchBox } from "@/components/SearchBox";
import { SearchResults } from "@/components/SearchResults";
import { FeedSkeleton } from "@/components/Skeletons";
import { runSearch } from "@/lib/search";
import { SEARCH_MAX, SEARCH_MIN } from "@/lib/search-query";

export const metadata: Metadata = {
  title: "Search",
  // Result pages change all the time; keep them out of search engines.
  robots: { index: false, follow: true },
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <>
      <PageHeading eyebrow="Looking for something?" title="Search" />
      <Suspense
        fallback={
          <>
            <SearchBox />
            <div className="mt-6">
              <FeedSkeleton />
            </div>
          </>
        }
      >
        {searchParams.then((sp) => (
          <Results raw={first(sp.q)} />
        ))}
      </Suspense>
    </>
  );
}

async function Results({ raw }: { raw: string | undefined }) {
  const result = await runSearch(raw ?? "", null);
  const q = result.status === "invalid" ? result.check.q : result.q;
  // key: a new query resets the box and the result list.
  const box = <SearchBox key={q} defaultValue={q} />;

  if (result.status === "invalid") {
    const hint = {
      empty: "Search post titles and text. Try ‘ema datshi’, ‘Paro’ or a word in Dzongkha.",
      short: `Type at least ${SEARCH_MIN} characters.`,
      long: `That's a long search. Keep it under ${SEARCH_MAX} characters.`,
    }[result.check.reason];
    return (
      <>
        {box}
        <p className="mt-4 text-ink-soft" role={result.check.reason === "empty" ? undefined : "alert"}>
          {hint}
        </p>
      </>
    );
  }

  if (result.status === "limited") {
    return (
      <>
        {box}
        <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          You&apos;re searching a bit fast. Have a sip of Ara and try again in a minute.
        </p>
      </>
    );
  }

  const { page } = result;
  return (
    <>
      {box}
      <div className="mt-6">
        {page.posts.length === 0 ? (
          <EmptyState emoji="🔎" title={`No talks found for ‘${q}’.`}>
            <p>
              Try another word — or{" "}
              <Link href="/new" className="font-semibold text-primary underline underline-offset-4">
                start this talk yourself
              </Link>
              .
            </p>
          </EmptyState>
        ) : (
          <>
            <p className="mb-3 text-sm text-ink-soft">
              Results for <span className="font-semibold text-navy">‘{q}’</span>
            </p>
            <SearchResults key={q} q={q} initial={page} />
          </>
        )}
      </div>
    </>
  );
}
