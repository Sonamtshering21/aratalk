"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FeedPage, FeedPost } from "@/lib/feed-types";
import { searchTerms } from "@/lib/search-query";
import { PostCard } from "./PostCard";
import { PostCardSkeleton } from "./Skeletons";

type Status = "idle" | "loading" | "error" | "limited";

/** Search results, 20 at a time, loading more as you scroll (like the feed). */
export function SearchResults({ q, initial }: { q: string; initial: FeedPage }) {
  const [posts, setPosts] = useState<FeedPost[]>(initial.posts);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [now, setNow] = useState(initial.readAt);
  const [status, setStatus] = useState<Status>("idle");
  const loadingRef = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const terms = searchTerms(q);

  const loadMore = useCallback(async () => {
    if (!cursor || loadingRef.current) return;
    loadingRef.current = true;
    setStatus("loading");
    try {
      const res = await fetch(`/api/search?${new URLSearchParams({ q, cursor })}`, { cache: "no-store" });
      if (res.status === 429) {
        setStatus("limited");
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const page = (await res.json()) as FeedPage;
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...page.posts.filter((p) => !seen.has(p.id))];
      });
      setCursor(page.nextCursor);
      setNow(page.readAt);
      setStatus("idle");
    } catch {
      setStatus("error");
    } finally {
      loadingRef.current = false;
    }
  }, [cursor, q]);

  // Fetch the next page when the sentinel comes within ~1.5 screens.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor || status === "limited") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadMore();
      },
      { rootMargin: "0px 0px 800px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, loadMore, status]);

  return (
    <div>
      <div className="space-y-5">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} now={now} highlight={terms} />
        ))}
        {status === "loading" && (
          <div className="space-y-5" role="status" aria-label="Loading more results">
            <PostCardSkeleton />
            <PostCardSkeleton />
          </div>
        )}
      </div>

      <div ref={sentinel} aria-hidden="true" className="h-px" />

      <div className="mt-6 flex flex-col items-center gap-2 text-center">
        {status === "error" && (
          <p role="alert" className="text-sm font-semibold text-danger">
            Couldn&apos;t load more results. Check your connection and try again.
          </p>
        )}
        {status === "limited" && (
          <p role="alert" className="text-sm font-semibold text-danger">
            You&apos;re searching a bit fast. Have a sip of Ara and try again in a minute.
          </p>
        )}
        {cursor && status !== "loading" && (
          <button
            type="button"
            onClick={() => void loadMore()}
            className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-navy underline decoration-navy/30 underline-offset-[6px] transition hover:decoration-highlight"
          >
            {status === "error" || status === "limited" ? "Try again" : "Load more"}
          </button>
        )}
        {!cursor && <p className="py-4 font-serif text-lg text-ink-soft italic">That&apos;s everything for &lsquo;{q}&rsquo;</p>}
      </div>
    </div>
  );
}
