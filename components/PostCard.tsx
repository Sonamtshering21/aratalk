import Link from "next/link";
import type { FeedPost } from "@/lib/feed-types";
import { formatCount } from "@/lib/format";
import { CardViewTracker } from "./CardViewTracker";
import { timeAgo } from "@/lib/time";
import { Avatar } from "./Avatar";
import { BookmarkButton } from "./BookmarkButton";
import { Highlight } from "./Highlight";
import { LikeButton } from "./LikeButton";
import { ShareButton } from "./ShareButton";
import { ViewCount } from "./ViewCount";
import { ChatIcon } from "./icons";

// Renders on the server (first page) and the client (infinite scroll pages).
export function PostCard({
  post,
  now,
  highlight,
}: {
  post: FeedPost;
  now: number;
  /** Search terms to mark in the title and excerpt. */
  highlight?: string[];
}) {
  const href = `/post/${post.id}`;
  const createdAt = new Date(post.createdAt);
  return (
    <article className="group relative min-w-0 rounded-card border border-line bg-card p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover max-[399px]:px-4 sm:px-6">
      <CardViewTracker postId={post.id} />
      <div className="mb-3 flex min-w-0 items-center gap-1.5 text-[0.8125rem]">
        <Avatar nickname={post.nickname} />
        {/* min-w: the nickname never shrinks away next to the time and the bookmark. */}
        <span className="min-w-[4.5rem] truncate font-semibold text-navy">{post.nickname}</span>
        <span className="text-ink-soft" aria-hidden="true">·</span>
        <time dateTime={post.createdAt} className="shrink-0 text-ink-soft">
          {timeAgo(createdAt, now)}
        </time>
        <span className="-my-2 -mr-3 ml-auto shrink-0">
          <BookmarkButton postId={post.id} />
        </span>
      </div>

      <h2 className="font-serif text-[1.4rem] leading-snug font-medium tracking-tight wrap-anywhere text-navy">
        {/* Stretched link: the whole card is tappable, buttons sit above it. */}
        <Link href={href} className="after:absolute after:inset-0 after:rounded-card">
          <Highlight text={post.title} terms={highlight} />
        </Link>
      </h2>
      <p className="mt-2 line-clamp-3 text-[0.95rem] leading-relaxed wrap-anywhere text-ink-soft">
        <Highlight text={post.excerpt} terms={highlight} />
      </p>

      <div className="mt-4 -mb-2 flex items-center gap-1 border-t border-line pt-2 [&>*:first-child]:-ml-3">
        <LikeButton id={post.id} initialLiked={post.likedByMe} initialCount={post.likeCount} />
        <Link
          href={`${href}#comments`}
          className="relative z-10 inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-soft transition hover:bg-paper hover:text-navy active:scale-95"
          aria-label={`${post.commentCount} comments`}
        >
          <ChatIcon size={19} />
          <span className="tabular-nums">{formatCount(post.commentCount)}</span>
        </Link>
        <ShareButton
          postId={post.id}
          title={post.title}
          excerpt={post.excerpt}
          initialCount={post.shareCount}
          initialShared={post.sharedByMe}
        />
        <span className="ml-auto">
          <ViewCount postId={post.id} initial={post.viewCount} />
        </span>
      </div>
    </article>
  );
}
