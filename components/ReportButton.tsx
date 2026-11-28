"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reportContent } from "@/app/actions";
import { FlagIcon } from "./icons";

type Props = {
  targetType: "POST" | "COMMENT";
  targetId: string;
  /** Where to go if the reported item gets hidden (e.g. "/" for posts). */
  hiddenRedirect?: string;
};

export function ReportButton({ targetType, targetId, hiddenRedirect }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const inputId = useId();
  const label = targetType === "POST" ? "post" : "comment";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const result = await reportContent({ targetType, targetId, reason });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setMessage(result.message);
        setOpen(false);
        if (result.hidden) {
          if (hiddenRedirect) router.push(hiddenRedirect);
          else router.refresh();
        }
      } catch {
        setError("Couldn't send the report. Please try again.");
      }
    });
  }

  if (message) {
    return (
      <p role="status" className="flex min-h-11 items-center px-2 text-[0.8125rem] text-ink-soft italic">
        {message}
      </p>
    );
  }

  return (
    // Closed: sits inline in an action row. Open: the form takes a full row.
    <div className={open ? "w-full basis-full" : undefined}>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-[5px] px-2 text-[0.8125rem] text-ink-soft transition-colors hover:bg-espresso/[0.06] hover:text-espresso active:bg-espresso/10"
        >
          <FlagIcon size={15} /> Report
        </button>
      ) : (
        <form onSubmit={submit} className="animate-fade-in my-2 rounded-[5px] border border-rule bg-paper p-3">
          <label htmlFor={inputId} className="block text-sm font-semibold text-espresso">
            Report this {label}
          </label>
          <input
            id={inputId}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            placeholder="What’s wrong with it? (optional)"
            className="mt-2 min-h-11 w-full rounded-[5px] border border-espresso/25 bg-card px-3 text-base text-ink placeholder:text-ink-soft focus:border-gold-deep focus:outline-none focus-visible:outline-2 focus-visible:outline-gold-deep focus-visible:outline-offset-0 sm:text-sm"
          />
          {error && (
            <p role="alert" className="mt-2 text-xs font-semibold text-danger">
              {error}
            </p>
          )}
          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-11 rounded-[5px] px-3 text-sm text-ink-soft transition-colors hover:bg-espresso/[0.06] hover:text-espresso active:bg-espresso/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className="min-h-11 rounded-[5px] bg-espresso px-4 text-sm font-semibold text-cream transition-colors hover:bg-espresso-soft active:bg-ink disabled:cursor-not-allowed disabled:bg-cream-deep disabled:text-ink-soft"
            >
              {pending ? "Sending…" : "Send report"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
