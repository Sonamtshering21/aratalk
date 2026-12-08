"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getSaved, getSavedServer, removeSaved, subscribeSaved } from "@/lib/bookmarks";
import type { FeedPost } from "@/lib/feed-types";
import { EmptyState } from "./EmptyState";
import { PostCard } from "./PostCard";
import { FeedSkeleton } from "./Skeletons";

type Loaded = { posts: FeedPost[]; readAt: number };

const noSubscribe = () => () => {};

/**
 * Saved posts: ids come from this browser, the posts from one request when the
 * page opens. Posts that were deleted or hidden since are dropped from the list.
 */
export function SavedList() {
  const saved = useSyncExternalStore(subscribeSaved, getSaved, getSavedServer);
  // False during the server render and hydration, true after: saved ids only exist in the browser.
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    // One request, once, with the ids saved when the page opened.
    const ids = getSaved();
    if (ids.length === 0) return;
    let active = true;
    fetch(`/api/posts/by-ids?ids=${encodeURIComponent(ids.join(","))}`, { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<Loaded & { missing: string[] }>;
      })
      .then((data) => {
        if (!active) return;
        removeSaved(data.missing); // deleted or hidden since
        setLoaded({ posts: data.posts, readAt: data.readAt });
      })
      .catch(() => active && setError(true));
    return () => {
      active = false;
    };
  }, []);

  if (!hydrated) return <FeedSkeleton />;

  // Unsaving a post here removes it from the list right away.
  const visible = loaded?.posts.filter((p) => saved.includes(p.id)) ?? [];

  if (saved.length === 0 || (loaded && visible.length === 0)) {
    return (
      <EmptyState emoji="🔖" title="Nothing saved yet">
        <p>
          Tap the bookmark on any post to keep it here for later.{" "}
          <Link href="/" className="font-semibold text-primary underline underline-offset-4">
            Browse the feed
          </Link>
          .
        </p>
      </EmptyState>
    );
  }

  if (error) {
    return (
      <p role="alert" className="text-sm font-semibold text-danger">
        Couldn&apos;t load your saved posts. Check your connection and try again.
      </p>
    );
  }

  if (!loaded) return <FeedSkeleton />;

  return (
    <div className="space-y-5">
      {visible.map((post) => (
        <PostCard key={post.id} post={post} now={loaded.readAt} />
      ))}
    </div>
  );
}
