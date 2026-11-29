"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { OwnResult } from "@/app/actions";
import { withinEditWindow } from "@/lib/ownership";
import { MoreIcon } from "./icons";

type Props = {
  /** "post" or "comment" (or "reply"), for labels. */
  label: string;
  /** ISO time the item was created. */
  createdAt: string;
  /** Server time (ms) when this data was read; see serverNow below. */
  now: number;
  /** False for content hidden by reports: delete only. */
  canEdit: boolean;
  /** What else goes when this is deleted, e.g. "Its comments will be deleted too." */
  deleteNote?: string;
  onEdit?: () => void;
  onDelete: () => Promise<OwnResult>;
  onDeleted: () => void;
};

/**
 * The "⋯" menu on your own post or comment: Edit (first 10 minutes only) and
 * Delete with a confirm step. Shown only when the server said the item is
 * yours; every action is checked again on the server.
 */
export function OwnerMenu({ label, createdAt, now, canEdit, deleteNote, onEdit, onDelete, onDeleted }: Props) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [editable, setEditable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // The phone's clock may be wrong, so judge the edit window by the server's
  // clock: the server time at load plus the time since this mounted.
  const mountedAt = useRef<number | null>(null);
  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  function toggle() {
    if (open) return close();
    const serverNow = now + (mountedAt.current === null ? 0 : Date.now() - mountedAt.current);
    setEditable(canEdit && !!onEdit && withinEditWindow(new Date(createdAt).getTime(), serverNow));
    setConfirming(false);
    setError(null);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setConfirming(false);
  }

  // Close on a tap outside or Escape.
  useEffect(() => {
    if (!open) return;
    const shut = () => {
      setOpen(false);
      setConfirming(false);
    };
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) shut();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        shut();
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function remove() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await onDelete();
        if (result.ok) {
          close();
          onDeleted();
        } else {
          setError(result.error);
        }
      } catch {
        setError("Couldn't delete it. Please try again.");
      }
    });
  }

  const item =
    "flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm font-bold transition hover:bg-cream active:scale-[0.98]";

  return (
    <div ref={root} className="relative z-20">
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-label={`Options for your ${label}`}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className="grid size-11 place-items-center rounded-full text-ink-soft transition hover:bg-cream hover:text-espresso active:scale-95"
      >
        <MoreIcon size={20} />
      </button>

      {open && (
        <div
          id={menuId}
          className="absolute top-full right-0 mt-1 w-60 max-w-[calc(100vw-2rem)] rounded-2xl border border-espresso/10 bg-card p-1.5 text-left shadow-card-hover"
        >
          {!confirming ? (
            <>
              {editable && (
                <button
                  type="button"
                  className={`${item} text-espresso`}
                  onClick={() => {
                    close();
                    onEdit?.();
                  }}
                >
                  Edit
                </button>
              )}
              <button type="button" className={`${item} text-danger`} onClick={() => setConfirming(true)}>
                Delete
              </button>
              {canEdit && !editable && onEdit && (
                <p className="px-3 pt-1 pb-1.5 text-xs text-ink-soft">Editing is only possible in the first 10 minutes.</p>
              )}
            </>
          ) : (
            <div className="p-2" role="group" aria-label={`Confirm deleting your ${label}`}>
              <p className="text-sm font-bold text-ink">Delete your {label}?</p>
              <p className="mt-0.5 text-xs text-ink-soft">
                {deleteNote ? `${deleteNote} ` : ""}This can&apos;t be undone.
              </p>
              {error && (
                <p role="alert" className="mt-2 text-xs font-semibold text-danger">
                  {error}
                </p>
              )}
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={remove}
                  className="min-h-11 flex-1 rounded-full bg-danger-strong px-3 text-sm font-bold text-on-danger transition hover:opacity-90 active:scale-95 disabled:opacity-60"
                >
                  {pending ? "Deleting…" : "Delete"}
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setConfirming(false)}
                  className="min-h-11 flex-1 rounded-full border border-espresso/15 px-3 text-sm font-bold text-espresso transition hover:bg-cream"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
