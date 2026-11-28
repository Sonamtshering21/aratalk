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
      className={isReply ? "mt-2" : undefined}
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
        placeholder={isReply ? `Reply to ${replyingTo ?? "this comment"}…` : "Say something kind, or something true…"}
        className="w-full resize-y rounded-[5px] border border-espresso/25 bg-card px-3.5 py-3 text-base leading-relaxed text-ink placeholder:text-ink-soft transition-colors hover:border-espresso/40 focus:border-gold-deep focus:outline-none focus-visible:outline-2 focus-visible:outline-gold-deep focus-visible:outline-offset-0"
      />
      {state.error && (
        <p role="alert" className="mt-2 border-l-2 border-danger pl-3 text-sm font-semibold text-danger">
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
              className="min-h-11 rounded-[5px] px-3 text-sm text-ink-soft transition-colors hover:bg-espresso/[0.06] hover:text-espresso active:bg-espresso/10"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={pending || body.trim().length === 0}
            className="inline-flex min-h-11 items-center gap-2 rounded-[5px] bg-espresso px-4 text-sm font-semibold text-cream transition-colors hover:bg-espresso-soft active:bg-ink disabled:cursor-not-allowed disabled:bg-cream-deep disabled:text-ink-soft"
          >
            <SendIcon size={16} />
            {pending ? "Sending…" : isReply ? "Reply" : "Post comment"}
          </button>
        </div>
      </div>
    </form>
  );
}
