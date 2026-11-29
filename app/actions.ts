"use server";

import { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isCrawler } from "@/lib/bots";
import { deleteCommentInTx, deletePostInTx } from "@/lib/content-delete";
import { EDIT_WINDOW_MS } from "@/lib/ownership";
import {
  markAllRead,
  markRead,
  notify,
  notifyLike,
  removeForComment,
  removeForPost,
  removeLikeNotification,
  unreadCount,
} from "@/lib/notifications";
import type { CommentItem } from "@/lib/comment-types";
import { prisma } from "@/lib/prisma";
import { hashedIp, requireIdentity, type Identity } from "@/lib/identity";
import { rateLimit, type LimitName } from "@/lib/rate-limit";
import {
  MAX_LINKS,
  commentSchema,
  countLinks,
  firstError,
  idSchema,
  postSchema,
  reportSchema,
} from "@/lib/validation";

// Server Actions always answer with HTTP 200 (Next.js has no way to set their
// status), so refusals carry the status in the result: 401 no browser cookie,
// 403 crawler, 429 rate limited. The /api/views route returns real statuses.
export type DeniedStatus = 401 | 403 | 429;

export type FormState = {
  error?: string;
  status?: DeniedStatus;
  ok?: boolean;
  nonce?: number;
  /** The created reply, so the thread can show it without loading every reply. */
  reply?: CommentItem;
};

const HIDE_AFTER_REPORTS = 5;
const DUPLICATE_WINDOW_MS = 60 * 60_000;

const DENIED: Record<DeniedStatus, string> = {
  401: "Please refresh the page and try again.",
  403: "This action isn't available.",
  429: "You're going a bit fast. Have a sip of Ara and try again in a moment.",
};
type Denied = { error: string; status: DeniedStatus };
const deny = (status: DeniedStatus): Denied => ({ error: DENIED[status], status });

/** Who is writing: a real browser with the anonymous cookie, or a refusal. */
async function writer(): Promise<Identity | Denied> {
  if (isCrawler((await headers()).get("user-agent"))) return deny(403);
  return (await requireIdentity()) ?? deny(401);
}
const isDenied = (v: Identity | Denied): v is Denied => "status" in v;

async function withinLimit(name: LimitName, me: Identity): Promise<boolean> {
  return rateLimit(name, me.hash, await hashedIp());
}

const field = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

/** Bots tend to fill every field; humans never see this one. */
const isBot = (formData: FormData) => field(formData, "website").length > 0;

// ---------------------------------------------------------------- posts

export async function createPost(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (isBot(formData)) redirect("/");

  const parsed = postSchema.safeParse({
    title: field(formData, "title"),
    body: field(formData, "body"),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { title, body } = parsed.data;

  if (countLinks(title) + countLinks(body) > MAX_LINKS) {
    return { error: `Please keep it to ${MAX_LINKS} links or fewer.` };
  }

  const me = await writer();
  if (isDenied(me)) return me;
  // Independent checks, one round trip.
  const [allowed, duplicate] = await Promise.all([
    withinLimit("post", me),
    prisma.post.findFirst({
      where: { title, body, createdAt: { gte: new Date(Date.now() - DUPLICATE_WINDOW_MS) } },
      select: { id: true },
    }),
  ]);
  if (!allowed) return deny(429);
  if (duplicate) {
    return { error: "This exact post was already shared in the last hour." };
  }

  const post = await prisma.post.create({
    data: { title, body, nickname: me.nickname, authorHash: me.hash },
    select: { id: true },
  });

  redirect(`/post/${post.id}`);
}

// ---------------------------------------------------------------- likes

export type LikeResult =
  | { ok: true; liked: boolean; likeCount: number }
  | { ok: false; error: string; status?: DeniedStatus };

export async function toggleLike(postId: string): Promise<LikeResult> {
  const id = idSchema.safeParse(postId);
  if (!id.success) return { ok: false, error: "Post not found." };

  const me = await writer();
  if (isDenied(me)) return { ok: false, ...me };
  // Independent checks, one round trip.
  const [allowed, post] = await Promise.all([
    withinLimit("like", me),
    prisma.post.findFirst({ where: { id: id.data, hidden: false }, select: { id: true, authorHash: true } }),
  ]);
  if (!allowed) return { ok: false, ...deny(429) };
  if (!post) return { ok: false, error: "Post not found." };

  // Toggle in one atomic statement: remove the like if it exists, otherwise add
  // it, and move the counter by the same amount.
  const [r] = await prisma.$queryRaw<{ deleted: number; inserted: number; likeCount: number }[]>`
    WITH del AS (
      DELETE FROM "Like" WHERE "postId" = ${post.id} AND "userHash" = ${me.hash} RETURNING 1
    ), ins AS (
      INSERT INTO "Like" ("postId", "userHash")
      SELECT ${post.id}, ${me.hash} WHERE NOT EXISTS (SELECT 1 FROM del)
      ON CONFLICT DO NOTHING RETURNING 1
    ), upd AS (
      UPDATE "Post" SET "likeCount" = "likeCount" + (SELECT count(*) FROM ins) - (SELECT count(*) FROM del)
      WHERE "id" = ${post.id} RETURNING "likeCount"
    )
    SELECT (SELECT count(*) FROM del)::int AS "deleted", (SELECT count(*) FROM ins)::int AS "inserted",
           (SELECT "likeCount" FROM upd) AS "likeCount"`;
  // Notify the author only when a like row was really added (not for a
  // concurrent duplicate tap), and take it back on unlike.
  if (r.inserted > 0) {
    await notifyLike({ recipientHash: post.authorHash, type: "POST_LIKE", postId: post.id, actorNickname: me.nickname, actorHash: me.hash });
  } else if (r.deleted > 0) {
    await removeLikeNotification("POST_LIKE", post.id, null, me.hash);
  }
  // A concurrent tap may have added it first (insert skipped): it is liked either way.
  return { ok: true, liked: r.deleted === 0, likeCount: r.likeCount };
}

/** Like/unlike a comment or reply. Shares the post like rate limit. */
export async function toggleCommentLike(commentId: string): Promise<LikeResult> {
  const id = idSchema.safeParse(commentId);
  if (!id.success) return { ok: false, error: "Comment not found." };

  const me = await writer();
  if (isDenied(me)) return { ok: false, ...me };
  const [allowed, comment] = await Promise.all([
    withinLimit("like", me),
    prisma.comment.findFirst({
      where: { id: id.data, hidden: false, post: { hidden: false } },
      select: { id: true, postId: true, authorHash: true },
    }),
  ]);
  if (!allowed) return { ok: false, ...deny(429) };
  if (!comment) return { ok: false, error: "Comment not found." };

  const [r] = await prisma.$queryRaw<{ deleted: number; inserted: number; likeCount: number }[]>`
    WITH del AS (
      DELETE FROM "CommentLike" WHERE "commentId" = ${comment.id} AND "userHash" = ${me.hash} RETURNING 1
    ), ins AS (
      INSERT INTO "CommentLike" ("commentId", "userHash")
      SELECT ${comment.id}, ${me.hash} WHERE NOT EXISTS (SELECT 1 FROM del)
      ON CONFLICT DO NOTHING RETURNING 1
    ), upd AS (
      UPDATE "Comment" SET "likeCount" = "likeCount" + (SELECT count(*) FROM ins) - (SELECT count(*) FROM del)
      WHERE "id" = ${comment.id} RETURNING "likeCount"
    )
    SELECT (SELECT count(*) FROM del)::int AS "deleted", (SELECT count(*) FROM ins)::int AS "inserted",
           (SELECT "likeCount" FROM upd) AS "likeCount"`;
  if (r.inserted > 0) {
    await notifyLike({
      recipientHash: comment.authorHash,
      type: "COMMENT_LIKE",
      postId: comment.postId,
      commentId: comment.id,
      actorNickname: me.nickname,
      actorHash: me.hash,
    });
  } else if (r.deleted > 0) {
    await removeLikeNotification("COMMENT_LIKE", comment.postId, comment.id, me.hash);
  }
  return { ok: true, liked: r.deleted === 0, likeCount: r.likeCount };
}

// ---------------------------------------------------------------- shares

export type ShareResult =
  | { ok: true; shareCount: number; counted: boolean }
  | { ok: false; error: string; status?: DeniedStatus };

/**
 * Record that this browser shared a post (native share completed, a share
 * target was tapped, or the link was copied). Counts once per browser per post.
 * Same guards as likes: real browser with the anonymous cookie, rate limited.
 */
export async function recordShare(postId: string): Promise<ShareResult> {
  const id = idSchema.safeParse(postId);
  if (!id.success) return { ok: false, error: "Post not found." };

  const me = await writer();
  if (isDenied(me)) return { ok: false, ...me };
  const [allowed, post] = await Promise.all([
    withinLimit("share", me),
    prisma.post.findFirst({ where: { id: id.data, hidden: false }, select: { id: true } }),
  ]);
  if (!allowed) return { ok: false, ...deny(429) };
  if (!post) return { ok: false, error: "Post not found." };

  // Unique (postId, userHash): a repeat share by the same browser is skipped,
  // and the counter only moves when a row was added. One statement.
  const [r] = await prisma.$queryRaw<{ counted: number; shareCount: number }[]>`
    WITH ins AS (
      INSERT INTO "PostShare" ("postId", "userHash") VALUES (${post.id}, ${me.hash})
      ON CONFLICT DO NOTHING RETURNING 1
    ), upd AS (
      UPDATE "Post" SET "shareCount" = "shareCount" + (SELECT count(*) FROM ins)
      WHERE "id" = ${post.id} RETURNING "shareCount"
    )
    SELECT (SELECT count(*) FROM ins)::int AS "counted", (SELECT "shareCount" FROM upd) AS "shareCount"`;
  return { ok: true, shareCount: r.shareCount, counted: r.counted > 0 };
}

// ---------------------------------------------------------------- comments

/**
 * Add a comment, or a reply when `parentId` is given.
 * Replies are one level deep: replying to a reply attaches to its top-level parent.
 */
export async function addComment(
  postId: string,
  parentId: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (isBot(formData)) return { ok: true, nonce: Date.now() };

  const id = idSchema.safeParse(postId);
  if (!id.success) return { error: "Post not found." };
  const parent = parentId === null ? null : idSchema.safeParse(parentId);
  if (parent && !parent.success) return { error: "That comment no longer exists." };

  const parsed = commentSchema.safeParse({ body: field(formData, "body") });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { body } = parsed.data;

  if (countLinks(body) > MAX_LINKS) {
    return { error: `Please keep it to ${MAX_LINKS} links or fewer.` };
  }

  const me = await writer();
  if (isDenied(me)) return me;
  // Independent checks, one round trip.
  const [allowed, post, target] = await Promise.all([
    withinLimit("comment", me),
    prisma.post.findFirst({ where: { id: id.data, hidden: false }, select: { id: true, authorHash: true } }),
    parent
      ? prisma.comment.findFirst({
          where: { id: parent.data, postId: id.data },
          select: { id: true, parentId: true, authorHash: true },
        })
      : null,
  ]);
  if (!allowed) return deny(429);
  if (!post) return { error: "This post is no longer available." };
  if (parent && !target) return { error: "That comment no longer exists." };
  const topLevelId = target ? (target.parentId ?? target.id) : null;

  const [created] = await prisma.$transaction([
    prisma.comment.create({
      data: {
        postId: post.id,
        parentId: topLevelId,
        body,
        nickname: me.nickname,
        authorHash: me.hash,
      },
      select: { id: true, body: true, nickname: true, likeCount: true, createdAt: true },
    }),
    prisma.post.update({
      where: { id: post.id },
      data: { commentCount: { increment: 1 } },
      select: { id: true },
    }),
  ]);

  // Tell the author of the comment replied to, and the post's author (one
  // notice each; never yourself). A failed notice mustn't fail the comment.
  try {
    await notify([
      ...(target
        ? [{ recipientHash: target.authorHash, type: "REPLY" as const, postId: post.id, commentId: created.id, actorNickname: me.nickname, actorHash: me.hash }]
        : []),
      { recipientHash: post.authorHash, type: "COMMENT" as const, postId: post.id, commentId: created.id, actorNickname: me.nickname, actorHash: me.hash },
    ]);
  } catch (e) {
    console.error("[aratalk] notification failed", e);
  }

  const reply: CommentItem | undefined = topLevelId
    ? { ...created, createdAt: created.createdAt.toISOString(), likedByMe: false, mine: true, edited: false }
    : undefined;
  return { ok: true, nonce: Date.now(), reply };
}

// ---------------------------------------------------------------- reports

export type ReportResult =
  | { ok: true; message: string; hidden: boolean }
  | { ok: false; error: string; status?: DeniedStatus };

export async function reportContent(input: {
  targetType: "POST" | "COMMENT";
  targetId: string;
  reason?: string;
}): Promise<ReportResult> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const { targetType, targetId, reason } = parsed.data;

  const me = await writer();
  if (isDenied(me)) return { ok: false, ...me };
  if (!(await withinLimit("report", me))) return { ok: false, ...deny(429) };

  try {
    const outcome = await prisma.$transaction(async (tx): Promise<"duplicate" | boolean> => {
      // ON CONFLICT DO NOTHING on (targetType, targetId, userHash): a repeat
      // report from the same browser inserts nothing and raises no error, so
      // the count stays put and nothing is logged. Atomic, so double taps are safe.
      const { count } = await tx.report.createMany({
        data: [{ targetType, targetId, userHash: me.hash, reason }],
        skipDuplicates: true,
      });
      if (count === 0) return "duplicate";

      if (targetType === "POST") {
        const post = await tx.post.update({
          where: { id: targetId },
          data: { reportCount: { increment: 1 } },
          select: { reportCount: true, hidden: true },
        });
        if (!post.hidden && post.reportCount >= HIDE_AFTER_REPORTS) {
          await tx.post.update({
            where: { id: targetId },
            data: { hidden: true },
            select: { id: true },
          });
          await removeForPost(targetId, tx);
          return true;
        }
        return post.hidden;
      }

      const comment = await tx.comment.update({
        where: { id: targetId },
        data: { reportCount: { increment: 1 } },
        select: { reportCount: true, hidden: true, postId: true },
      });
      if (!comment.hidden && comment.reportCount >= HIDE_AFTER_REPORTS) {
        await tx.comment.update({
          where: { id: targetId },
          data: { hidden: true },
          select: { id: true },
        });
        await tx.post.update({
          where: { id: comment.postId },
          data: { commentCount: { decrement: 1 } },
          select: { id: true },
        });
        await removeForComment(targetId, tx);
        return true;
      }
      return comment.hidden;
    });

    if (outcome === "duplicate") {
      return { ok: true, hidden: false, message: "You've already reported this. Thank you." };
    }
    const hidden = outcome;
    return {
      ok: true,
      hidden,
      message: hidden
        ? "Thanks. This has been hidden while we take a look."
        : "Thanks for letting us know. We'll take a look.",
    };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") {
      return { ok: false, error: "That content no longer exists." };
    }
    throw e;
  }
}

// ---------------------------------------------------------------- your own posts and comments
//
// The author is whoever has the same anonymous identity hash that created the
// item. Checked here, on the server, inside the same statement that changes it;
// the browser only ever gets a `mine` flag. Edits are allowed for 10 minutes
// and never on content hidden by reports. Deletes are allowed any time.

export type OwnResult = { ok: true } | { ok: false; error: string; status?: DeniedStatus };
export type EditCommentResult =
  | { ok: true; body: string }
  | { ok: false; error: string; status?: DeniedStatus };

const NOT_YOURS = "You can only change your own posts and comments.";
const EDIT_CLOSED = "Editing is only possible in the first 10 minutes.";
const HIDDEN_NO_EDIT = "This was hidden after reports, so it can't be edited. You can still delete it.";

/** Why an edit was refused, for a row that didn't match the edit conditions. */
function editRefusal(row: { authorHash: string; hidden: boolean; createdAt: Date } | null, me: Identity, now: number): string {
  if (!row) return "This no longer exists.";
  if (row.authorHash !== me.hash) return NOT_YOURS;
  if (row.hidden) return HIDDEN_NO_EDIT;
  if (now - row.createdAt.getTime() > EDIT_WINDOW_MS) return EDIT_CLOSED;
  return "Couldn't save your changes. Please try again.";
}

export async function editPost(postId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const id = idSchema.safeParse(postId);
  if (!id.success) return { error: "Post not found." };

  // Same rules as creating a post.
  const parsed = postSchema.safeParse({ title: field(formData, "title"), body: field(formData, "body") });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { title, body } = parsed.data;
  if (countLinks(title) + countLinks(body) > MAX_LINKS) {
    return { error: `Please keep it to ${MAX_LINKS} links or fewer.` };
  }

  const me = await writer();
  if (isDenied(me)) return me;
  const now = Date.now();
  const [allowed, duplicate] = await Promise.all([
    withinLimit("edit", me),
    prisma.post.findFirst({
      where: { title, body, id: { not: id.data }, createdAt: { gte: new Date(now - DUPLICATE_WINDOW_MS) } },
      select: { id: true },
    }),
  ]);
  if (!allowed) return deny(429);
  if (duplicate) return { error: "This exact post was already shared in the last hour." };

  // Owner, visible and inside the window: checked and applied in one statement.
  const { count } = await prisma.post.updateMany({
    where: { id: id.data, authorHash: me.hash, hidden: false, createdAt: { gte: new Date(now - EDIT_WINDOW_MS) } },
    data: { title, body, editedAt: new Date(now) },
  });
  if (count === 0) {
    const row = await prisma.post.findUnique({
      where: { id: id.data },
      select: { authorHash: true, hidden: true, createdAt: true },
    });
    return { error: editRefusal(row, me, now) };
  }
  return { ok: true, nonce: now };
}

export async function editComment(commentId: string, rawBody: string): Promise<EditCommentResult> {
  const id = idSchema.safeParse(commentId);
  if (!id.success) return { ok: false, error: "That comment no longer exists." };

  // Same rules as writing a comment.
  const parsed = commentSchema.safeParse({ body: typeof rawBody === "string" ? rawBody : "" });
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const { body } = parsed.data;
  if (countLinks(body) > MAX_LINKS) return { ok: false, error: `Please keep it to ${MAX_LINKS} links or fewer.` };

  const me = await writer();
  if (isDenied(me)) return { ok: false, ...me };
  if (!(await withinLimit("edit", me))) return { ok: false, ...deny(429) };

  const now = Date.now();
  const { count } = await prisma.comment.updateMany({
    where: {
      id: id.data,
      authorHash: me.hash,
      hidden: false,
      post: { hidden: false },
      createdAt: { gte: new Date(now - EDIT_WINDOW_MS) },
    },
    data: { body, editedAt: new Date(now) },
  });
  if (count === 0) {
    const row = await prisma.comment.findUnique({
      where: { id: id.data },
      select: { authorHash: true, hidden: true, createdAt: true },
    });
    return { ok: false, error: editRefusal(row, me, now) };
  }
  return { ok: true, body };
}

export async function deleteOwnPost(postId: string): Promise<OwnResult> {
  const id = idSchema.safeParse(postId);
  if (!id.success) return { ok: false, error: "Post not found." };
  const me = await writer();
  if (isDenied(me)) return { ok: false, ...me };
  if (!(await withinLimit("delete", me))) return { ok: false, ...deny(429) };

  const deleted = await prisma.$transaction(async (tx) => {
    // Hidden posts can be deleted by their author too.
    const post = await tx.post.findFirst({ where: { id: id.data, authorHash: me.hash }, select: { id: true } });
    if (!post) return false;
    await deletePostInTx(tx, post.id);
    return true;
  });
  return deleted ? { ok: true } : { ok: false, error: NOT_YOURS };
}

export async function deleteOwnComment(commentId: string): Promise<OwnResult> {
  const id = idSchema.safeParse(commentId);
  if (!id.success) return { ok: false, error: "That comment no longer exists." };
  const me = await writer();
  if (isDenied(me)) return { ok: false, ...me };
  if (!(await withinLimit("delete", me))) return { ok: false, ...deny(429) };

  const deleted = await prisma.$transaction(async (tx) => {
    const comment = await tx.comment.findFirst({
      where: { id: id.data, authorHash: me.hash },
      select: { id: true, postId: true, parentId: true, hidden: true },
    });
    if (!comment) return false;
    await deleteCommentInTx(tx, comment);
    return true;
  });
  return deleted ? { ok: true } : { ok: false, error: NOT_YOURS };
}

// ---------------------------------------------------------------- notifications

export type NotificationsResult = { ok: true; unread: number } | { ok: false; error: string; status?: DeniedStatus };

/** Mark one notification (group) read; answers with the new unread count for the bell. */
export async function markNotificationRead(key: string): Promise<NotificationsResult> {
  if (typeof key !== "string" || key.length > 140) return { ok: false, error: "Not found." };
  const me = await writer();
  if (isDenied(me)) return { ok: false, ...me };
  if (!(await withinLimit("notifications", me))) return { ok: false, ...deny(429) };
  await markRead(me.hash, key);
  return { ok: true, unread: await unreadCount(me.hash) };
}

export async function markAllNotificationsRead(): Promise<NotificationsResult> {
  const me = await writer();
  if (isDenied(me)) return { ok: false, ...me };
  if (!(await withinLimit("notifications", me))) return { ok: false, ...deny(429) };
  await markAllRead(me.hash);
  return { ok: true, unread: 0 };
}
