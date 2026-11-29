// Client-safe rules for authors managing their own posts and comments.
// Ownership itself is decided on the server (author hash = this browser's
// identity hash); the browser only ever receives a `mine` boolean.

/** Authors may edit a post or comment for this long after creating it. */
export const EDIT_WINDOW_MS = 10 * 60_000;

/** True while `createdAt` is inside the edit window at time `now` (both ms). */
export function withinEditWindow(createdAtMs: number, nowMs: number): boolean {
  return nowMs - createdAtMs <= EDIT_WINDOW_MS;
}
