// Browser-only: the latest unread notification count, from heartbeat
// responses and from marking notifications read. The header bell subscribes.

let unread: number | null = null;
const listeners = new Set<() => void>();

export function setUnreadCount(next: number) {
  if (!Number.isInteger(next) || next < 0 || next === unread) return;
  unread = next;
  for (const fn of listeners) fn();
}

export function subscribeUnread(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export const getUnread = () => unread;
