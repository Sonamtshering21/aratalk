import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPostPage } from "@/lib/queries";
import { timeAgo } from "@/lib/time";
import { Avatar } from "@/components/Avatar";
import { CommentForm } from "@/components/CommentForm";
import { CommentsSection } from "@/components/CommentsSection";
import { LikeButton } from "@/components/LikeButton";
import { ReportButton } from "@/components/ReportButton";
import { ViewCounter } from "@/components/ViewCounter";
import { ShareButton } from "@/components/ShareButton";
import { excerpt } from "@/lib/feed";
import { getPostPreview } from "@/lib/queries";
import { postUrl } from "@/lib/site";
import type { Metadata } from "next";
import { formatCount } from "@/lib/format";
import { PostPageSkeleton } from "@/components/Skeletons";
import { ArrowLeftIcon, ChatIcon } from "@/components/icons";

/** Per-post link previews. Hidden or missing posts get no preview content. */
export async function generateMetadata({ params }: PageProps<"/post/[id]">): Promise<Metadata> {
  const { id } = await params;
  const post = await getPostPreview(id);
  if (!post) return { title: "Post not found", robots: { index: false } };
  const description = excerpt(post.body, 160);
  return {
    title: post.title,
    description,
    alternates: { canonical: postUrl(id) },
    openGraph: {
      type: "article",
      siteName: "AraTalk",
      title: post.title,
      description,
      url: postUrl(id),
    },
    twitter: { card: "summary_large_image", title: post.title, description },
  };
}

export default function PostPage({ params }: PageProps<"/post/[id]">) {
  return (
    <>
      <Link
        href="/"
        className="-ml-2 mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-[5px] px-2 text-sm text-ink-soft transition-colors hover:bg-espresso/[0.06] hover:text-espresso active:bg-espresso/10"
      >
        <ArrowLeftIcon size={16} /> All talks
      </Link>
      <Suspense fallback={<PostPageSkeleton />}>
        {params.then(({ id }) => (
          <PostDetail id={id} />
        ))}
      </Suspense>
    </>
  );
}

async function PostDetail({ id }: { id: string }) {
  const data = await getPostPage(id);
  if (!data) notFound();
  const { post, comments, readAt: now } = data;

  return (
    <>
      <article className="max-w-[65ch]">
        <h1 className="font-serif text-[1.875rem] leading-[1.15] font-semibold tracking-[-0.015em] break-words text-ink sm:text-[2.375rem]">
          {post.title}
        </h1>

        <div className="mt-4 flex items-center gap-3 text-sm">
          <Avatar nickname={post.nickname} size="md" />
          <p className="min-w-0 leading-tight">
            <span className="block truncate font-semibold text-ink">{post.nickname}</span>
            <time dateTime={post.createdAt.toISOString()} className="text-[0.8125rem] text-ink-soft">
              {timeAgo(post.createdAt, now)}
            </time>
          </p>
        </div>

        <p className="mt-6 text-[1.0625rem] leading-[1.7] break-words whitespace-pre-wrap text-ink">
          {post.body}
        </p>

        <div className="mt-7 flex flex-wrap items-center border-y border-rule py-1">
          <div className="-ml-2 flex flex-wrap items-center">
            <LikeButton
              id={post.id}
              initialLiked={post.likedByMe}
              initialCount={post.likeCount}
              size="md"
            />
            <a
              href="#comments"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[5px] px-2 text-ink-soft transition-colors hover:bg-espresso/[0.06] hover:text-espresso active:bg-espresso/10"
            >
              <ChatIcon size={20} />
              <span className="tabular-nums">{formatCount(post.commentCount)}</span>
              <span className="sr-only">comments</span>
            </a>
            <ShareButton
              postId={post.id}
              title={post.title}
              excerpt={excerpt(post.body, 140)}
              initialCount={post.shareCount}
              initialShared={post.sharedByMe}
              size="md"
            />
            <ViewCounter postId={post.id} initialCount={post.viewCount} />
          </div>
          <div className="ml-auto">
            <ReportButton targetType="POST" targetId={post.id} hiddenRedirect="/" />
          </div>
        </div>
      </article>

      <section id="comments" className="mt-10 max-w-[65ch] scroll-mt-24">
        <h2 className="mb-4 flex items-baseline gap-2 font-serif text-[1.375rem] font-semibold text-espresso">
          Comments
          <span className="font-sans text-base font-normal text-ink-soft tabular-nums">
            {post.commentCount}
          </span>
        </h2>
        <CommentForm postId={post.id} />
        <div className="mt-6">
          <CommentsSection postId={post.id} initial={comments} now={now} />
        </div>
      </section>
    </>
  );
}
