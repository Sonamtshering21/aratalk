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
      <p role="status" className="flex min-h-11 items-center px-3 text-xs font-semibold text-ink-soft">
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
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-ink-soft transition hover:bg-paper hover:text-navy"
        >
          <FlagIcon size={16} /> Report
        </button>
      ) : (
        <form onSubmit={submit} className="mt-2 rounded-lg border border-line bg-paper p-3">
          <label htmlFor={inputId} className="block text-sm font-semibold text-navy">
            Report this {label}
          </label>
          <input
            id={inputId}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            placeholder="Reason (optional)"
            className="mt-2 min-h-11 w-full rounded-lg border border-line bg-card px-3 text-sm focus:border-primary focus:outline-none"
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
              className="min-h-11 rounded-lg px-4 text-sm font-semibold text-ink-soft hover:bg-paper-deep"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className="min-h-11 rounded-lg bg-navy px-4 text-sm font-semibold text-paper transition hover:bg-navy-soft active:scale-95 disabled:opacity-60"
            >
              {pending ? "Sending…" : "Send report"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
