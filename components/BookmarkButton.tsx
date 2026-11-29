"use client";

import { useSyncExternalStore } from "react";
import { getSaved, getSavedServer, subscribeSaved, toggleSaved } from "@/lib/bookmarks";
import { BookmarkIcon } from "./icons";

/** Save / unsave a post on this device (localStorage only; no server call). */
export function BookmarkButton({ postId, size = "sm" }: { postId: string; size?: "sm" | "md" }) {
  const saved = useSyncExternalStore(subscribeSaved, getSaved, getSavedServer).includes(postId);
  const md = size === "md";
  return (
    <button
      type="button"
      onClick={() => toggleSaved(postId)}
      aria-pressed={saved}
      aria-label={saved ? "Saved. Remove from saved posts" : "Save post"}
      title={saved ? "Saved on this device" : "Save on this device"}
      className={`relative z-10 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full transition active:scale-95 ${
        saved ? "text-gold-deep hover:bg-gold-soft" : "text-ink-soft hover:bg-cream hover:text-espresso"
      }`}
    >
      <BookmarkIcon filled={saved} size={md ? 22 : 19} />
    </button>
  );
}
