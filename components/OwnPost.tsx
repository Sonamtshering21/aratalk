"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { deleteOwnPost, editPost, type FormState } from "@/app/actions";
import { OwnerMenu } from "./OwnerMenu";

const TITLE_MAX = 120;
const BODY_MAX = 2000;
const BACK_TO_FEED_MS = 1200;

type Props = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  now: number;
  /** Nickname and time row (server-rendered). */
  meta: ReactNode;
  /** Title and text as normally shown (server-rendered). */
  content: ReactNode;
  /** Like / comment / share row (server-rendered). */
  footer: ReactNode;
};

/** Your own post on its page: the "⋯" menu, editing in place and deleting. */
export function OwnPost({ id, title, body, createdAt, now, meta, content, footer }: Props) {
  const [editing, setEditing] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!deleted) return;
    const t = setTimeout(() => router.replace("/"), BACK_TO_FEED_MS);
    return () => clearTimeout(t);
  }, [deleted, router]);

  if (deleted) {
    return (
      <p role="status" className="py-6 text-center font-bold text-espresso">
        Deleted. Taking you back to the feed…
      </p>
    );
  }

  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">{meta}</div>
        <div className="-mt-1 -mr-2 shrink-0">
          <OwnerMenu
            label="post"
            createdAt={createdAt}
            now={now}
            canEdit
            deleteNote="Its comments will be deleted too."
            onEdit={() => setEditing(true)}
            onDelete={() => deleteOwnPost(id)}
            onDeleted={() => setDeleted(true)}
          />
        </div>
      </div>
      {editing ? (
        <EditPostForm id={id} title={title} body={body} onDone={() => setEditing(false)} />
      ) : (
        content
      )}
      {!editing && footer}
    </>
  );
}

function EditPostForm({
  id,
  title: initialTitle,
  body: initialBody,
  onDone,
}: {
  id: string;
  title: string;
  body: string;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(editPost.bind(null, id), {});
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState(initialBody);
  const router = useRouter();
  const titleRef = useRef<HTMLInputElement>(null);

  // Saved: show the new text from the server, then leave edit mode.
  const onSaved = useEffectEvent(() => {
    router.refresh();
    onDone();
  });
  useEffect(() => {
    if (state.ok && state.nonce) onSaved();
  }, [state.ok, state.nonce]);

  useEffect(() => titleRef.current?.focus(), []);

  const field =
    "w-full rounded-2xl border border-espresso/15 bg-cream/50 px-4 text-base text-ink placeholder:text-ink-soft transition focus:border-gold focus:bg-card focus:outline-none";

  return (
    <form
      action={formAction}
      className="space-y-4"
      onKeyDown={(e) => {
        if (e.key === "Escape") onDone();
      }}
    >
      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor="edit-title" className="font-bold text-espresso">
            Title
          </label>
          <span className="text-xs text-ink-soft tabular-nums">
            {title.length}/{TITLE_MAX}
          </span>
        </div>
        <input
          ref={titleRef}
          id="edit-title"
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          minLength={3}
          maxLength={TITLE_MAX}
          autoComplete="off"
          className={`min-h-12 ${field}`}
        />
      </div>
      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor="edit-body" className="font-bold text-espresso">
            Description
          </label>
          <span className="text-xs text-ink-soft tabular-nums">
            {body.length}/{BODY_MAX}
          </span>
        </div>
        <textarea
          id="edit-body"
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          required
          maxLength={BODY_MAX}
          rows={7}
          className={`resize-y py-3 leading-relaxed ${field}`}
        />
      </div>
      {state.error && (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onDone}
          className="min-h-11 rounded-full px-4 text-sm font-bold text-ink-soft transition hover:bg-cream-deep hover:text-espresso"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending || title.trim().length < 3 || body.trim().length === 0}
          className="min-h-11 rounded-full bg-accent px-5 text-sm font-bold text-on-accent shadow-sm transition hover:bg-accent-hover active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100"
        >
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
