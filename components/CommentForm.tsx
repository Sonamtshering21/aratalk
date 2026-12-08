"use client";

import { useActionState, useEffect, useEffectEvent, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { addComment, type FormState } from "@/app/actions";
import type { CommentItem } from "@/lib/comment-types";
import { Honeypot } from "./Honeypot";
import { SendIcon } from "./icons";

const MAX = 1000;

type Props = {
  postId: string;
  /** When set, this form posts a reply to that comment. */
  parentId?: string;
  /** Label for the reply target, e.g. "Anonymous Yak". */
  replyingTo?: string;
  onCancel?: () => void;
  /** Called after a successful submit; replies come back so the thread can show them. */
  onDone?: (reply?: CommentItem) => void;
};

export function CommentForm({ postId, parentId, replyingTo, onCancel, onDone }: Props) {
  const isReply = parentId !== undefined;
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    addComment.bind(null, postId, parentId ?? null),
    {},
  );
  const [body, setBody] = useState("");
  const [handled, setHandled] = useState<number | undefined>(undefined);
  const router = useRouter();
  const fieldId = useId();

  // Clear the box once per successful submission.
  if (state.ok && state.nonce !== handled) {
    setHandled(state.nonce);
    setBody("");
  }

  // Pull in the fresh comment list once per successful submission.
  const onSuccess = useEffectEvent(() => {
    router.refresh();
    onDone?.(state.reply);
  });
  useEffect(() => {
    if (state.ok && state.nonce) onSuccess();
  }, [state.ok, state.nonce]);

  return (
    <form
      action={formAction}
      className={isReply ? "mt-2" : "rounded-card border border-line bg-card p-4 shadow-card"}
    >
      <Honeypot />
      <label htmlFor={fieldId} className="sr-only">
        {isReply ? `Reply to ${replyingTo ?? "comment"}` : "Write a comment"}
      </label>
      <textarea
        id={fieldId}
        name="body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && onCancel) onCancel();
        }}
        required
        maxLength={MAX}
        rows={isReply ? 2 : 3}
        autoFocus={isReply}
        placeholder={isReply ? `Reply to ${replyingTo ?? "this comment"}…` : "Add your thoughts…"}
        className="w-full resize-y rounded-lg border border-line bg-card px-4 py-3 text-base leading-relaxed text-ink placeholder:text-ink-soft transition focus:border-primary focus:outline-none"
      />
      {state.error && (
        <p role="alert" className="mt-2 rounded-lg bg-danger-soft px-3 py-2 text-sm font-semibold text-danger">
          {state.error}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-ink-soft tabular-nums">
          {body.length}/{MAX}
        </span>
        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-11 rounded-lg px-4 text-sm font-semibold text-ink-soft transition hover:bg-paper-deep hover:text-navy"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={pending || body.trim().length === 0}
            className="btn-stack inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <SendIcon size={17} />
            {pending ? "Sending…" : isReply ? "Reply" : "Comment"}
          </button>
        </div>
      </div>
    </form>
  );
}
