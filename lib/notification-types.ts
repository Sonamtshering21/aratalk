// Client-safe notification types (no server imports).

export const NOTIFICATIONS_PAGE_SIZE = 20;

export type NotificationKind = "COMMENT" | "REPLY" | "POST_LIKE" | "COMMENT_LIKE";

/**
 * One line on /notifications. Likes on the same post or comment are grouped
 * into one item ("5 people liked your post"). No hashes, ever.
 */
export type NotificationItem = {
  /** Opaque group key, used to mark the item read. */
  key: string;
  type: NotificationKind;
  /** Newest actor in the group. */
  actor: string;
  /** People in the group (likes); 1 for comments and replies. */
  count: number;
  postTitle: string;
  /** The comment that was written or liked, if any (plain text). */
  snippet: string | null;
  href: string;
  /** ISO time of the newest event in the group. */
  at: string;
  unread: boolean;
};

export type NotificationsPage = {
  items: NotificationItem[];
  hasMore: boolean;
  unread: number;
  readAt: number;
};

/** "9+" past nine. */
export function badgeText(count: number): string {
  return count > 9 ? "9+" : String(count);
}
