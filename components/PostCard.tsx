import Link from "next/link";
import type { FeedPost } from "@/lib/feed-types";
import { formatCount } from "@/lib/format";
import { CardViewTracker } from "./CardViewTracker";
import { timeAgo } from "@/lib/time";
import { Avatar } from "./Avatar";
import { LikeButton } from "./LikeButton";
import { ShareButton } from "./ShareButton";
import { ViewCount } from "./ViewCount";
import { ChatIcon } from "./icons";

// Renders on the server (first page) and the client (infinite scroll pages).
export function PostCard({ post, now }: { post: FeedPost; now: number }) {
  const href = `/post/${post.id}`;
  const createdAt = new Date(post.createdAt);
  return (
    <article className="group relative min-w-0 border-b border-rule pt-4 pb-2">
      <CardViewTracker postId={post.id} />
      <h2 className="font-serif text-[1.25rem] leading-snug font-semibold tracking-[-0.005em] wrap-anywhere text-ink">
        {/* Stretched link: the whole row is tappable, buttons sit above it. */}
        <Link
          href={href}
          className="decoration-gold decoration-1 underline-offset-4 group-hover:underline after:absolute after:inset-0"
        >
          {post.title}
        </Link>
      </h2>
      <p className="mt-1 line-clamp-2 text-[0.9375rem] leading-normal wrap-anywhere text-ink-soft">
        {post.excerpt}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-x-3">
        <div className="flex min-w-0 items-center gap-2 py-1 text-[0.8125rem] text-ink-soft max-sm:basis-full">
          <Avatar nickname={post.nickname} />
          <span className="min-w-0 truncate font-semibold text-ink">{post.nickname}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={post.createdAt} className="shrink-0">
            {timeAgo(createdAt, now)}
          </time>
        </div>

        <div className="-ml-2 flex items-center sm:-mr-2 sm:ml-auto">
          <LikeButton id={post.id} initialLiked={post.likedByMe} initialCount={post.likeCount} />
          <Link
            href={`${href}#comments`}
            className="relative z-10 inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-[5px] px-2 text-sm text-ink-soft transition-colors hover:bg-espresso/[0.06] hover:text-espresso active:bg-espresso/10"
            aria-label={`${post.commentCount} comments`}
          >
            <ChatIcon size={18} />
            <span className="tabular-nums">{formatCount(post.commentCount)}</span>
          </Link>
          <ShareButton
            postId={post.id}
            title={post.title}
            excerpt={post.excerpt}
            initialCount={post.shareCount}
            initialShared={post.sharedByMe}
          />
          <ViewCount postId={post.id} initial={post.viewCount} />
        </div>
      </div>
    </article>
  );
}
