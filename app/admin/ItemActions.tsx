"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { moderate, type ModerationInput } from "./actions";

type Props = {
  kind: "POST" | "COMMENT";
  id: string;
  hidden: boolean;
  reportCount: number;
};

const base =
  "inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-bold transition active:scale-95 disabled:opacity-50";
const quiet = `${base} border border-espresso/15 bg-card text-espresso hover:border-gold hover:text-gold-deep`;
const danger = `${base} border border-red-800/30 bg-card text-red-800 hover:bg-red-50`;

export function ItemActions({ kind, id, hidden, reportCount }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  function run(action: ModerationInput["action"]) {
    setResult(null);
    startTransition(async () => {
      try {
        const res = await moderate({ action, kind, id });
        setResult(res.ok ? { ok: true, text: res.message } : { ok: false, text: res.error });
        setConfirming(false);
        if (res.ok) router.refresh();
      } catch {
        setResult({ ok: false, text: "Something went wrong. Please try again." });
      }
    });
  }

  const label = kind === "POST" ? "post" : "comment";

  return (
    <div className="mt-3 border-t border-espresso/10 pt-3">
      {confirming ? (
        <div className="rounded-2xl bg-red-50 p-3" role="group" aria-label={`Confirm deleting this ${label}`}>
          <p className="text-sm font-bold text-red-800">
            Delete this {label} permanently?{" "}
            {kind === "POST" ? "Its comments go with it." : "Replies to it go with it."} This can&apos;t be undone.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => run("delete")}
              className={`${base} bg-red-800 text-white hover:bg-red-900`}
            >
              {pending ? "Deleting…" : "Yes, delete forever"}
            </button>
            <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={quiet}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {hidden ? (
            <button type="button" disabled={pending} onClick={() => run("unhide")} className={quiet}>
              Unhide
            </button>
          ) : (
            <button type="button" disabled={pending} onClick={() => run("hide")} className={quiet}>
              Hide
            </button>
          )}
          {reportCount > 0 && (
            <button type="button" disabled={pending} onClick={() => run("dismiss")} className={quiet}>
              Dismiss reports
            </button>
          )}
          <button type="button" disabled={pending} onClick={() => setConfirming(true)} className={danger}>
            Delete…
          </button>
        </div>
      )}
      {result && (
        <p role="status" className={`mt-2 text-sm font-semibold ${result.ok ? "text-green-800" : "text-red-800"}`}>
          {result.text}
        </p>
      )}
    </div>
  );
}
