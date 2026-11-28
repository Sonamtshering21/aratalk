"use client";

import { useState } from "react";
import type { CommentItem, RepliesPage, ThreadItem } from "@/lib/comment-types";
import { timeAgo } from "@/lib/time";
import { Avatar } from "./Avatar";
import { CommentForm } from "./CommentForm";
import { LikeButton } from "./LikeButton";
import { ReportButton } from "./ReportButton";
import { ReplyIcon } from "./icons";

type ReplyTarget = { id: string; nickname: string };

const byTime = (a: CommentItem, b: CommentItem) =>
  a.createdAt === b.createdAt ? a.id.localeCompare(b.id) : a.createdAt.localeCompare(b.createdAt);

/** Merge reply lists, newest data winning, oldest first. */
function mergeReplies(...lists: CommentItem[][]): CommentItem[] {
  const map = new Map<string, CommentItem>();
  for (const list of lists) for (const r of list) map.set(r.id, r);
  return [...map.values()].sort(byTime);
}

export function CommentThread({
  postId,
  thread,
  now,
}: {
  postId: string;
  thread: ThreadItem;
  now: number;
}) {
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  // Replies loaded with "View more", and replies this browser just posted.
  const [loaded, setLoaded] = useState<CommentItem[]>([]);
  const [own, setOwn] = useState<CommentItem[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");

  const { comment } = thread;
  const replies = mergeReplies(own, thread.replies, loaded);
  const nextCursor = cursor === undefined ? thread.repliesCursor : cursor;
  const remaining = Math.max(0, thread.replyCount - replies.length);

  async function loadMore() {
    if (!nextCursor || status === "loading") return;
    setStatus("loading");
    try {
      const res = await fetch(
        `/api/comments/${thread.id}/replies?cursor=${encodeURIComponent(nextCursor)}`,
        { cache: "no-store" },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const page = (await res.json()) as RepliesPage;
      setLoaded((prev) => mergeReplies(prev, page.replies));
      setCursor(page.nextCursor);
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  const replyBox = (target: ReplyTarget) =>
    replyTo?.id === target.id && (
      // No avatar-indent on phones so the box keeps enough width inside replies.
      <div className="pb-2 sm:pl-8">
        <CommentForm
          // The server attaches replies-to-replies to the top-level comment.
          postId={postId}
          parentId={target.id}
          replyingTo={target.nickname}
          onCancel={() => setReplyTo(null)}
          onDone={(reply) => {
            setReplyTo(null);
            if (reply) setOwn((prev) => mergeReplies(prev, [reply]));
          }}
        />
      </div>
    );

  return (
    <li className="min-w-0 border-b border-rule pt-4 pb-1">
      {comment ? (
        <>
          <CommentRow comment={comment} now={now} onReply={() => setReplyTo(comment)} />
          {replyBox(comment)}
        </>
      ) : (
        <p className="flex min-h-11 items-center pb-3 font-serif text-sm text-ink-soft italic">
          This comment was hidden after reports.
        </p>
      )}

      {replies.length > 0 && (
        <div className="mt-1 mb-3 ml-3 border-l border-espresso/20 pl-3.5 sm:pl-5">
          <ol className="space-y-1" aria-label="Replies">
            {replies.map((reply) => (
              <li key={reply.id} className="min-w-0 pt-2">
                <CommentRow comment={reply} now={now} onReply={() => setReplyTo(reply)} />
                {replyBox(reply)}
              </li>
            ))}
          </ol>
          {nextCursor && remaining > 0 && (
            <button
              type="button"
              onClick={() => void loadMore()}
              disabled={status === "loading"}
              className="mt-1 -ml-2 inline-flex min-h-11 items-center rounded-[5px] px-2 text-sm font-semibold text-gold-deep transition-colors hover:bg-gold-soft/70 active:bg-gold-soft disabled:opacity-60"
            >
              {status === "loading"
                ? "Loading…"
                : status === "error"
                  ? "Couldn't load replies. Try again"
                  : `View ${remaining} more ${remaining === 1 ? "reply" : "replies"}`}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function CommentRow({
  comment,
  now,
  onReply,
}: {
  comment: CommentItem;
  now: number;
  onReply: () => void;
}) {
  return (
    <article className="min-w-0">
      <div className="flex min-w-0 items-center gap-2 text-[0.8125rem] text-ink-soft">
        <Avatar nickname={comment.nickname} />
        <span className="min-w-0 truncate font-semibold text-ink">{comment.nickname}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={comment.createdAt} className="shrink-0">
          {timeAgo(new Date(comment.createdAt), now)}
        </time>
      </div>
      <p className="mt-1 pl-8 leading-relaxed wrap-anywhere whitespace-pre-wrap text-ink">
        {comment.body}
      </p>
      <div className="flex flex-wrap items-center pl-6">
        <LikeButton
          id={comment.id}
          target="comment"
          initialLiked={comment.likedByMe}
          initialCount={comment.likeCount}
          size="xs"
        />
        <button
          type="button"
          onClick={onReply}
          aria-label={`Reply to ${comment.nickname}`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-[5px] px-2 text-[0.8125rem] text-ink-soft transition-colors hover:bg-espresso/[0.06] hover:text-espresso active:bg-espresso/10"
        >
          <ReplyIcon size={15} /> Reply
        </button>
        <ReportButton targetType="COMMENT" targetId={comment.id} />
      </div>
    </article>
  );
}
