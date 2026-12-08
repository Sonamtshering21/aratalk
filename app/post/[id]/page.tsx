import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPostPage } from "@/lib/queries";
import { timeAgo } from "@/lib/time";
import { Avatar } from "@/components/Avatar";
import { BookmarkButton } from "@/components/BookmarkButton";
import { CommentForm } from "@/components/CommentForm";
import { CommentsSection } from "@/components/CommentsSection";
import { LikeButton } from "@/components/LikeButton";
import { OwnPost } from "@/components/OwnPost";
import { ReportButton } from "@/components/ReportButton";
import { ViewCounter } from "@/components/ViewCounter";
import { ShareButton } from "@/components/ShareButton";
import { excerpt } from "@/lib/feed";
import { getPostPreview } from "@/lib/queries";
import { postUrl } from "@/lib/site";
import type { Metadata } from "next";
import { formatCount } from "@/lib/format";
import { PostPageSkeleton } from "@/components/Skeletons";
import { BackLink } from "@/components/PageHeading";
import { ChatIcon } from "@/components/icons";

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
      <BackLink />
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

  const meta = (
    <div className="mb-4 flex items-center gap-3 text-sm">
      <Avatar nickname={post.nickname} size="md" />
      <div className="min-w-0">
        <p className="truncate font-semibold text-navy">{post.nickname}</p>
        <p className="text-ink-soft">
          <time dateTime={post.createdAt.toISOString()}>{timeAgo(post.createdAt, now)}</time>
          {post.edited && <span> · edited</span>}
        </p>
      </div>
    </div>
  );
  const content = (
    <>
      <h1 className="font-serif text-[2rem] leading-[1.15] font-medium tracking-tight break-words text-navy sm:text-[2.6rem]">
        {post.title}
      </h1>
      <p className="mt-5 text-[1.05rem] leading-relaxed break-words whitespace-pre-wrap text-ink sm:text-lg sm:leading-relaxed">
        {post.body}
      </p>
    </>
  );
  const footer = (
    <div className="mt-7 flex flex-wrap items-center gap-1 border-t border-line pt-3">
      <div className="-ml-3 flex flex-wrap items-center gap-1">
        <LikeButton
          id={post.id}
          initialLiked={post.likedByMe}
          initialCount={post.likeCount}
          size="md"
        />
        <a
          href="#comments"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 font-semibold text-ink-soft transition hover:bg-paper hover:text-navy"
        >
          <ChatIcon size={22} />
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
      {/* Save and Report together on the right (on their own line on small phones). */}
      <div className="-mr-2 ml-auto flex flex-wrap items-center justify-end has-[form]:mr-0 has-[form]:basis-full">
        <BookmarkButton postId={post.id} size="md" />
        <ReportButton targetType="POST" targetId={post.id} hiddenRedirect="/" />
      </div>
    </div>
  );

  return (
    <>
      <article className="rounded-card border border-line bg-card p-5 shadow-card sm:p-8">
        {post.mine ? (
          // Your own post: adds the "⋯" menu (edit for 10 minutes, delete).
          <OwnPost
            id={post.id}
            title={post.title}
            body={post.body}
            createdAt={post.createdAt.toISOString()}
            now={now}
            meta={meta}
            content={content}
            footer={footer}
          />
        ) : (
          <>
            {meta}
            {content}
            {footer}
          </>
        )}
      </article>

      <section id="comments" className="mt-12 scroll-mt-24">
        <p className="font-serif text-primary italic">What people are saying</p>
        <h2 className="mt-1 mb-4 font-serif text-3xl font-medium tracking-tight text-navy">
          Comments <span className="text-ink-soft">({post.commentCount})</span>
        </h2>
        <CommentForm postId={post.id} />
        <div className="mt-5">
          <CommentsSection postId={post.id} initial={comments} now={now} />
        </div>
      </section>
    </>
  );
}
