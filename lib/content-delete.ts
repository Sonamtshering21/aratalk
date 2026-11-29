import type { Prisma } from "@prisma/client";

// Permanent deletes, shared by the author's own delete (app/actions.ts) and the
// moderator (app/admin/actions.ts). Run inside a transaction.
//
// Post.commentCount counts visible comments (replies included), the same way
// addComment and reportContent keep it, so deletes move it by the number of
// visible comments removed. Report rows aren't linked by foreign key, so they
// are removed explicitly.

type Tx = Prisma.TransactionClient;

/** Delete a post with its comments, likes, views, shares and reports. */
export async function deletePostInTx(tx: Tx, postId: string): Promise<void> {
  const comments = await tx.comment.findMany({ where: { postId }, select: { id: true } });
  await tx.report.deleteMany({
    where: {
      OR: [
        { targetType: "POST", targetId: postId },
        { targetType: "COMMENT", targetId: { in: comments.map((c) => c.id) } },
      ],
    },
  });
  // Comments, likes, views and shares go with it (onDelete: Cascade).
  await tx.post.delete({ where: { id: postId }, select: { id: true } });
}

/**
 * Delete a comment; a top-level comment takes its replies with it.
 * Returns how many replies were removed with it.
 */
export async function deleteCommentInTx(
  tx: Tx,
  comment: { id: string; postId: string; parentId: string | null; hidden: boolean },
): Promise<number> {
  const replies = comment.parentId
    ? []
    : await tx.comment.findMany({ where: { parentId: comment.id }, select: { id: true, hidden: true } });
  const visibleRemoved = (comment.hidden ? 0 : 1) + replies.filter((r) => !r.hidden).length;
  await tx.report.deleteMany({
    where: { targetType: "COMMENT", targetId: { in: [comment.id, ...replies.map((r) => r.id)] } },
  });
  await tx.comment.delete({ where: { id: comment.id }, select: { id: true } });
  if (visibleRemoved > 0) {
    await tx.$executeRaw`UPDATE "Post" SET "commentCount" = GREATEST("commentCount" - ${visibleRemoved}, 0) WHERE "id" = ${comment.postId}`;
  }
  return replies.length;
}
