"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { deleteOwnComment, editComment } from "@/app/actions";
import type { CommentItem, RepliesPage, ThreadItem } from "@/lib/comment-types";
import { timeAgo } from "@/lib/time";
import { Avatar } from "./Avatar";
import { CommentForm } from "./CommentForm";
import { LikeButton } from "./LikeButton";
import { OwnerMenu } from "./OwnerMenu";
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
  // Deleted by its author here: the comment and its replies are gone.
  const [deleted, setDeleted] = useState(false);
  const router = useRouter();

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
      <div className="pb-2 sm:pl-10.5">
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

  if (deleted) {
    return (
      <li className="min-w-0 rounded-card border border-line bg-card px-4 py-3 shadow-card">
        <p role="status" className="flex min-h-11 items-center text-sm font-semibold text-ink-soft">
          Comment deleted.
        </p>
      </li>
    );
  }

  const onThreadDeleted = () => {
    setDeleted(true);
    router.refresh(); // comment counts
  };

  return (
    <li className="min-w-0 rounded-card border border-line bg-card px-4 pt-4 pb-1 shadow-card">
      {comment ? (
        <>
          <CommentRow
            comment={comment}
            now={now}
            onReply={() => setReplyTo(comment)}
            deleteNote={thread.replyCount > 0 ? "Its replies will be deleted too." : undefined}
            onDeleted={onThreadDeleted}
          />
          {replyBox(comment)}
        </>
      ) : (
        <div className="flex items-center justify-between gap-2 pb-3">
          <p className="flex min-h-11 items-center gap-2 text-sm text-ink-soft italic">
            <span aria-hidden="true">🙈</span> This comment was hidden
          </p>
          {thread.hiddenMine && (
            // Hidden after reports: its author can delete it, not edit it.
            <OwnerMenu
              label="comment"
              createdAt={thread.createdAt}
              now={now}
              canEdit={false}
              deleteNote="Its replies will be deleted too."
              onDelete={() => deleteOwnComment(thread.id)}
              onDeleted={onThreadDeleted}
            />
          )}
        </div>
      )}

      {replies.length > 0 && (
        <div className="mt-1 mb-3 ml-1 border-l-2 border-highlight/70 pl-2.5 min-[360px]:ml-3 min-[360px]:pl-3 sm:ml-4 sm:pl-4">
          <ol className="space-y-1" aria-label="Replies">
            {replies.map((reply) => (
              <li key={reply.id} className="min-w-0 pt-2">
                <CommentRow
                  comment={reply}
                  now={now}
                  isReply
                  onReply={() => setReplyTo(reply)}
                  onDeleted={() => router.refresh()}
                />
                {replyBox(reply)}
              </li>
            ))}
          </ol>
          {nextCursor && remaining > 0 && (
            <button
              type="button"
              onClick={() => void loadMore()}
              disabled={status === "loading"}
              className="mt-1 inline-flex min-h-11 items-center px-3 text-sm font-medium text-navy underline decoration-navy/30 underline-offset-[6px] transition hover:decoration-highlight disabled:opacity-60"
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

const COMMENT_MAX = 1000;

function CommentRow({
  comment,
  now,
  isReply = false,
  deleteNote,
  onReply,
  onDeleted,
}: {
  comment: CommentItem;
  now: number;
  isReply?: boolean;
  deleteNote?: string;
  onReply: () => void;
  onDeleted: () => void;
}) {
  // After an edit, show the saved text right away (no reload needed).
  const [saved, setSaved] = useState<{ body: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const body = saved?.body ?? comment.body;
  const edited = comment.edited || saved !== null;
  const label = isReply ? "reply" : "comment";

  if (deleted) {
    return (
      <p role="status" className="flex min-h-11 items-center text-sm font-semibold text-ink-soft">
        Reply deleted.
      </p>
    );
  }

  return (
    // id: notifications link straight to a comment (/post/…#comment-…).
    <article id={`comment-${comment.id}`} className="min-w-0 scroll-mt-24">
      <div className="flex min-w-0 items-center gap-1.5 text-[0.8125rem]">
        <Avatar nickname={comment.nickname} />
        {/* min-w: the nickname never shrinks away next to the time and the ⋯ button. */}
        <span className="min-w-[4.5rem] truncate font-semibold text-navy">{comment.nickname}</span>
        <span className="text-ink-soft" aria-hidden="true">·</span>
        <time dateTime={comment.createdAt} className="min-w-0 truncate text-ink-soft">
          {timeAgo(new Date(comment.createdAt), now)}
        </time>
        {comment.mine && (
          <div className="-my-2 -mr-2 ml-auto shrink-0">
            <OwnerMenu
              label={label}
              createdAt={comment.createdAt}
              now={now}
              canEdit
              deleteNote={deleteNote}
              onEdit={() => setEditing(true)}
              onDelete={() => deleteOwnComment(comment.id)}
              onDeleted={() => {
                if (isReply) setDeleted(true);
                onDeleted();
              }}
            />
          </div>
        )}
      </div>
      {editing ? (
        <EditCommentForm
          id={comment.id}
          initial={body}
          onCancel={() => setEditing(false)}
          onSaved={(newBody) => {
            setSaved({ body: newBody });
            setEditing(false);
          }}
        />
      ) : (
        <p className="mt-1.5 pl-10.5 leading-relaxed wrap-anywhere whitespace-pre-wrap text-ink">
          {body}
          {/* At the end of the text so it can wrap on narrow phones. */}
          {edited && <span className="ml-1.5 text-xs whitespace-nowrap text-ink-soft">(edited)</span>}
        </p>
      )}
      <div className="-ml-3 flex flex-wrap items-center pl-10.5">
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
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-ink-soft transition hover:bg-paper hover:text-navy active:scale-95"
        >
          <ReplyIcon size={16} /> Reply
        </button>
        <ReportButton targetType="COMMENT" targetId={comment.id} />
      </div>
    </article>
  );
}

function EditCommentForm({
  id,
  initial,
  onCancel,
  onSaved,
}: {
  id: string;
  initial: string;
  onCancel: () => void;
  onSaved: (body: string) => void;
}) {
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const result = await editComment(id, text);
        if (result.ok) onSaved(result.body);
        else setError(result.error);
      } catch {
        setError("Couldn't save your changes. Please try again.");
      }
    });
  }

  return (
    // No avatar indent on phones so the box keeps enough width inside replies.
    <form onSubmit={save} className="mt-2 sm:pl-10.5">
      <label htmlFor={`edit-${id}`} className="sr-only">
        Edit your comment
      </label>
      <textarea
        id={`edit-${id}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onCancel();
        }}
        autoFocus
        required
        maxLength={COMMENT_MAX}
        rows={3}
        className="w-full resize-y rounded-lg border border-line bg-card px-4 py-3 text-base leading-relaxed text-ink transition focus:border-primary focus:outline-none"
      />
      {error && (
        <p role="alert" className="mt-2 rounded-lg bg-danger-soft px-3 py-2 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-ink-soft tabular-nums">
          {text.length}/{COMMENT_MAX}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-11 rounded-lg px-4 text-sm font-semibold text-ink-soft transition hover:bg-paper-deep hover:text-navy"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={pending || text.trim().length === 0}
            className="btn-stack min-h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </form>
  );
}
