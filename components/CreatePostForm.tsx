"use client";

import { useActionState, useState } from "react";
import { createPost, type FormState } from "@/app/actions";
import { Honeypot } from "./Honeypot";

const TITLE_MAX = 120;
const BODY_MAX = 2000;

export function CreatePostForm() {
  const [state, formAction, pending] = useActionState<FormState, FormData>(createPost, {});
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const titleOk = title.trim().length >= 3;
  const bodyOk = body.trim().length >= 1;

  return (
    <form action={formAction} className="max-w-[65ch] space-y-6">
      <Honeypot />

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor="title" className="font-semibold text-espresso">
            Title
          </label>
          <span className="text-xs text-ink-soft tabular-nums">
            {title.length}/{TITLE_MAX}
          </span>
        </div>
        <input
          id="title"
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          minLength={3}
          maxLength={TITLE_MAX}
          autoComplete="off"
          placeholder="e.g. Where’s the best ema datshi in Paro?"
          className="min-h-12 w-full rounded-[5px] border border-espresso/25 bg-card px-3.5 font-serif text-lg text-ink placeholder:font-sans placeholder:text-base placeholder:text-ink-soft transition-colors hover:border-espresso/40 focus:border-gold-deep focus:outline-none focus-visible:outline-2 focus-visible:outline-gold-deep focus-visible:outline-offset-0"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor="body" className="font-semibold text-espresso">
            Say more
          </label>
          <span className="text-xs text-ink-soft tabular-nums">
            {body.length}/{BODY_MAX}
          </span>
        </div>
        <textarea
          id="body"
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          required
          maxLength={BODY_MAX}
          rows={7}
          placeholder="Tell the story or ask the question. Leave out names, yours and anyone else’s."
          className="w-full resize-y rounded-[5px] border border-espresso/25 bg-card px-3.5 py-3 text-base leading-relaxed text-ink placeholder:text-ink-soft transition-colors hover:border-espresso/40 focus:border-gold-deep focus:outline-none focus-visible:outline-2 focus-visible:outline-gold-deep focus-visible:outline-offset-0"
        />
      </div>

      {state.error && (
        <p role="alert" className="border-l-2 border-danger pl-3 text-sm font-semibold text-danger">
          {state.error}
        </p>
      )}

      <div className="flex flex-col-reverse items-stretch gap-3 border-t border-rule pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-soft">
          You&apos;ll post under a random nickname. Text only, up to 2 links.
        </p>
        <button
          type="submit"
          disabled={pending || !titleOk || !bodyOk}
          className="min-h-12 rounded-[5px] bg-espresso px-5 font-semibold text-cream transition-colors hover:bg-espresso-soft active:bg-ink disabled:cursor-not-allowed disabled:bg-cream-deep disabled:text-ink-soft"
        >
          {pending ? "Pouring…" : "Post anonymously"}
        </button>
      </div>
    </form>
  );
}
