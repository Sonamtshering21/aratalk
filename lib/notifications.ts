import { Prisma, type NotificationType } from "@prisma/client";
import { excerpt } from "./feed";
import {
  NOTIFICATIONS_PAGE_SIZE,
  type NotificationItem,
  type NotificationKind,
  type NotificationsPage,
} from "./notification-types";
import { prisma } from "./prisma";

// Notifications for anonymous browsers: "someone commented / replied / liked".
//
// - The recipient is the author's identity hash; it never leaves the server.
// - You are never notified about your own actions.
// - Likes are stored one row per liker (so unliking removes yours and nobody
//   is counted twice) and grouped per post/comment when shown.
// - Rows go with their post/comment (foreign keys, cascade), are removed when
//   it's hidden (removeFor*), and are pruned after 30 days.
// - No polling of its own: the unread count rides on the presence heartbeat
//   and on page loads.

const RETENTION_MS = 30 * 86_400_000;
const CLEANUP_CHANCE = 0.01;
const LIKE_TYPES: NotificationType[] = ["POST_LIKE", "COMMENT_LIKE"];

type Db = Prisma.TransactionClient | typeof prisma;

export type NewNotification = {
  recipientHash: string;
  type: NotificationType;
  postId: string;
  commentId?: string | null;
  actorNickname: string;
  actorHash: string;
};

async function prune(db: Db) {
  if (Math.random() < CLEANUP_CHANCE) {
    await db.notification.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - RETENTION_MS) } } });
  }
}

/**
 * Create notifications, skipping any about the recipient's own action. One per
 * recipient: list the most specific first (a reply notice before "commented on
 * your post"), so someone who owns both gets one.
 */
export async function notify(items: NewNotification[], db: Db = prisma): Promise<void> {
  const seen = new Set<string>();
  const data = items.filter((n) => {
    if (!n.recipientHash || n.recipientHash === n.actorHash || seen.has(n.recipientHash)) return false;
    seen.add(n.recipientHash);
    return true;
  });
  if (data.length > 0) await db.notification.createMany({ data });
  await prune(db);
}

/** A like was added: one row per liker (replacing an older one from the same person). */
export async function notifyLike(n: NewNotification): Promise<void> {
  if (n.recipientHash === n.actorHash) return;
  await prisma.$transaction([
    prisma.notification.deleteMany({
      where: { type: n.type, postId: n.postId, commentId: n.commentId ?? null, actorHash: n.actorHash },
    }),
    prisma.notification.create({ data: { ...n, commentId: n.commentId ?? null } }),
  ]);
  await prune(prisma);
}

/** A like was removed: take that person's like notification back. */
export async function removeLikeNotification(
  type: "POST_LIKE" | "COMMENT_LIKE",
  postId: string,
  commentId: string | null,
  actorHash: string,
): Promise<void> {
  await prisma.notification.deleteMany({ where: { type, postId, commentId, actorHash } });
}

/** A post was hidden: everything about it goes (its comments' notifications too). */
export async function removeForPost(postId: string, db: Db = prisma): Promise<void> {
  await db.notification.deleteMany({ where: { postId } });
}

/** A comment was hidden: its own notification and likes on it go. */
export async function removeForComment(commentId: string, db: Db = prisma): Promise<void> {
  await db.notification.deleteMany({ where: { commentId } });
}

// ---------------------------------------------------------------- reading

// Likes on the same target are one group; anything else is its own group.
const GROUP_KEY = Prisma.sql`CASE WHEN n."type" IN ('POST_LIKE', 'COMMENT_LIKE')
  THEN 'L:' || n."type"::text || ':' || n."postId" || ':' || coalesce(n."commentId", '')
  ELSE 'N:' || n."id" END`;

/** Unread items (groups) for this browser. One indexed query. */
export async function unreadCount(recipientHash: string): Promise<number> {
  const [row] = await prisma.$queryRaw<{ count: number }[]>`
    SELECT count(DISTINCT ${GROUP_KEY})::int AS "count"
    FROM "Notification" n
    WHERE n."recipientHash" = ${recipientHash} AND n."readAt" IS NULL`;
  return row?.count ?? 0;
}

type GroupRow = {
  key: string;
  type: NotificationKind;
  postId: string;
  commentId: string | null;
  at: Date;
  count: number;
  actor: string;
  unread: boolean;
};

/** One page (1-based) of grouped notifications, newest first. */
export async function getNotificationsPage(recipientHash: string, page: number): Promise<NotificationsPage> {
  const readAt = Date.now();
  const offset = (page - 1) * NOTIFICATIONS_PAGE_SIZE;
  const [groups, unread] = await Promise.all([
    prisma.$queryRaw<GroupRow[]>`
      SELECT g."key", g."type", g."postId", g."commentId", g."at", g."count", g."actor", g."unread"
      FROM (
        SELECT ${GROUP_KEY} AS "key", n."type"::text AS "type", n."postId", n."commentId",
               max(n."createdAt") AS "at", count(*)::int AS "count",
               (array_agg(n."actorNickname" ORDER BY n."createdAt" DESC))[1] AS "actor",
               bool_or(n."readAt" IS NULL) AS "unread"
        FROM "Notification" n
        WHERE n."recipientHash" = ${recipientHash}
        GROUP BY 1, 2, 3, 4
      ) g
      ORDER BY g."at" DESC, g."key" DESC
      LIMIT ${NOTIFICATIONS_PAGE_SIZE + 1} OFFSET ${offset}`,
    unreadCount(recipientHash),
  ]);

  const shown = groups.slice(0, NOTIFICATIONS_PAGE_SIZE);
  // Titles and comment text, visible items only (explicit public fields).
  const [posts, comments] = await Promise.all([
    prisma.post.findMany({
      where: { id: { in: [...new Set(shown.map((g) => g.postId))] }, hidden: false },
      select: { id: true, title: true },
    }),
    prisma.comment.findMany({
      where: { id: { in: shown.flatMap((g) => (g.commentId ? [g.commentId] : [])) }, hidden: false },
      select: { id: true, body: true },
    }),
  ]);
  const titles = new Map(posts.map((p) => [p.id, p.title]));
  const bodies = new Map(comments.map((c) => [c.id, c.body]));

  const items: NotificationItem[] = shown.flatMap((g) => {
    const postTitle = titles.get(g.postId);
    if (postTitle === undefined) return []; // hidden since (its rows are being removed)
    const body = g.commentId ? bodies.get(g.commentId) : undefined;
    if (g.commentId && body === undefined) return [];
    return [
      {
        key: g.key,
        type: g.type,
        actor: g.actor,
        count: g.count,
        postTitle,
        snippet: body === undefined ? null : excerpt(body, 120),
        href: `/post/${g.postId}${g.commentId ? `#comment-${g.commentId}` : ""}`,
        at: g.at.toISOString(),
        unread: g.unread,
      },
    ];
  });
  return { items, hasMore: groups.length > NOTIFICATIONS_PAGE_SIZE, unread, readAt };
}

// ---------------------------------------------------------------- marking read

const ID = "[a-z0-9]{1,40}";
const LIKE_KEY = new RegExp(`^L:(POST_LIKE|COMMENT_LIKE):(${ID}):(${ID})?$`);
const ONE_KEY = new RegExp(`^N:(${ID})$`);

/** Mark one item (group) read. Only this recipient's rows are touched. */
export async function markRead(recipientHash: string, key: string): Promise<void> {
  const like = LIKE_KEY.exec(key);
  const one = ONE_KEY.exec(key);
  let where: Prisma.NotificationWhereInput;
  if (like) where = { type: like[1] as NotificationType, postId: like[2], commentId: like[3] ?? null };
  else if (one) where = { id: one[1], type: { notIn: LIKE_TYPES } };
  else return;
  await prisma.notification.updateMany({
    where: { ...where, recipientHash, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function markAllRead(recipientHash: string): Promise<void> {
  await prisma.notification.updateMany({ where: { recipientHash, readAt: null }, data: { readAt: new Date() } });
}
