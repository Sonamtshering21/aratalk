"use server";

import { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isAdmin } from "@/lib/admin";
import {
  adminCookie,
  adminEnabled,
  createAdminToken,
  passwordMatches,
} from "@/lib/admin-session";
import { hashedIp } from "@/lib/identity";
import { prisma } from "@/lib/prisma";
import { rateLimitAdminLogin } from "@/lib/rate-limit";
import { idSchema } from "@/lib/validation";

// ---------------------------------------------------------------- login

export type LoginState = { error?: string };

export async function adminLogin(_prev: LoginState, formData: FormData): Promise<LoginState> {
  // Count every attempt before looking at the password.
  if (!(await rateLimitAdminLogin(await hashedIp()))) {
    return { error: "Too many attempts. Try again in 15 minutes." };
  }
  const password = formData.get("password");
  const token = adminEnabled() && typeof password === "string" && passwordMatches(password) ? createAdminToken(Date.now()) : null;
  if (!token) return { error: "That password isn't right." };

  (await cookies()).set(adminCookie(token));
  redirect("/admin");
}

export async function adminLogout(): Promise<void> {
  // Expire it with the same attributes it was set with: browsers ignore a
  // "__Host-" cookie update that isn't Secure, so a bare delete() wouldn't stick.
  (await cookies()).set({ ...adminCookie(""), maxAge: 0 });
  redirect("/");
}

// ---------------------------------------------------------------- moderation

const moderationSchema = z.object({
  action: z.enum(["hide", "unhide", "delete", "dismiss"]),
  kind: z.enum(["POST", "COMMENT"]),
  id: idSchema,
});
export type ModerationInput = z.input<typeof moderationSchema>;
export type ModerationResult = { ok: true; message: string } | { ok: false; error: string };

/** The item was deleted (e.g. by another tab) before this action ran. */
class Gone extends Error {}

/**
 * Post.commentCount counts visible comments (replies included), the same way
 * addComment and reportContent keep it. Every change below keeps it in step.
 */
export async function moderate(input: ModerationInput): Promise<ModerationResult> {
  // Authorize inside the action: never trust that the page was protected.
  if (!(await isAdmin())) return { ok: false, error: "Your session has ended. Log in again." };
  const parsed = moderationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid request." };
  const { action, kind, id } = parsed.data;

  try {
    const message = await prisma.$transaction(async (tx) => {
      if (kind === "POST") {
        switch (action) {
          case "hide":
            await tx.post.update({ where: { id }, data: { hidden: true }, select: { id: true } });
            return "Post hidden.";
          case "unhide":
            await tx.post.update({ where: { id }, data: { hidden: false }, select: { id: true } });
            return "Post visible again.";
          case "dismiss":
            await tx.report.deleteMany({ where: { targetType: "POST", targetId: id } });
            await tx.post.update({ where: { id }, data: { reportCount: 0, hidden: false }, select: { id: true } });
            return "Reports cleared. The post stays visible.";
          case "delete": {
            const comments = await tx.comment.findMany({ where: { postId: id }, select: { id: true } });
            await tx.report.deleteMany({
              where: {
                OR: [
                  { targetType: "POST", targetId: id },
                  { targetType: "COMMENT", targetId: { in: comments.map((c) => c.id) } },
                ],
              },
            });
            // Comments, likes, views and shares go with it (onDelete: Cascade).
            await tx.post.delete({ where: { id }, select: { id: true } });
            return "Post deleted permanently.";
          }
        }
      }

      const comment = await tx.comment.findUnique({
        where: { id },
        select: { id: true, postId: true, parentId: true, hidden: true },
      });
      if (!comment) throw new Gone();
      const adjustCount = (by: number) =>
        by === 0
          ? Promise.resolve()
          : tx.$executeRaw`UPDATE "Post" SET "commentCount" = GREATEST("commentCount" + ${by}, 0) WHERE "id" = ${comment.postId}`;

      switch (action) {
        case "hide":
          if (!comment.hidden) {
            await tx.comment.update({ where: { id }, data: { hidden: true }, select: { id: true } });
            await adjustCount(-1);
          }
          return "Comment hidden.";
        case "unhide":
          if (comment.hidden) {
            await tx.comment.update({ where: { id }, data: { hidden: false }, select: { id: true } });
            await adjustCount(1);
          }
          return "Comment visible again.";
        case "dismiss":
          await tx.report.deleteMany({ where: { targetType: "COMMENT", targetId: id } });
          await tx.comment.update({ where: { id }, data: { reportCount: 0, hidden: false }, select: { id: true } });
          if (comment.hidden) await adjustCount(1);
          return "Reports cleared. The comment stays visible.";
        case "delete": {
          // A top-level comment takes its replies with it (onDelete: Cascade).
          const replies = comment.parentId
            ? []
            : await tx.comment.findMany({ where: { parentId: id }, select: { id: true, hidden: true } });
          const visibleRemoved = (comment.hidden ? 0 : 1) + replies.filter((r) => !r.hidden).length;
          await tx.report.deleteMany({
            where: { targetType: "COMMENT", targetId: { in: [id, ...replies.map((r) => r.id)] } },
          });
          await tx.comment.delete({ where: { id }, select: { id: true } });
          await adjustCount(-visibleRemoved);
          return replies.length > 0
            ? `Comment and ${replies.length} ${replies.length === 1 ? "reply" : "replies"} deleted permanently.`
            : "Comment deleted permanently.";
        }
      }
    });
    return { ok: true, message };
  } catch (e) {
    if (e instanceof Gone || (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025")) {
      return { ok: false, error: "That item no longer exists. Refresh the page." };
    }
    throw e;
  }
}
