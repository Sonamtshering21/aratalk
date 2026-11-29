// Reads for the admin dashboard. Every query selects explicit public fields:
// author hashes, reporter hashes, IPs and cookies are never loaded here.

import { connection } from "next/server";
import { prisma } from "./prisma";

export type AdminItem = {
  kind: "POST" | "COMMENT";
  id: string;
  /** Posts only. */
  title: string | null;
  body: string;
  nickname: string;
  createdAt: string;
  hidden: boolean;
  reportCount: number;
  /** Newest first. */
  reports: { reason: string | null; createdAt: string }[];
  /** The post a comment belongs to (or the post itself). */
  postId: string;
  postTitle: string;
  isReply: boolean;
  likeCount: number;
  commentCount: number | null;
};

export type AdminDashboard = {
  reported: AdminItem[];
  hidden: AdminItem[];
  recent: AdminItem[];
  readAt: number;
};

const LIMIT = 50;

const postSelect = {
  id: true,
  title: true,
  body: true,
  nickname: true,
  createdAt: true,
  hidden: true,
  reportCount: true,
  likeCount: true,
  commentCount: true,
} as const;

const commentSelect = {
  id: true,
  body: true,
  nickname: true,
  createdAt: true,
  hidden: true,
  reportCount: true,
  likeCount: true,
  parentId: true,
  post: { select: { id: true, title: true } },
} as const;

type PostRow = { id: string; title: string; body: string; nickname: string; createdAt: Date; hidden: boolean; reportCount: number; likeCount: number; commentCount: number };
type CommentRow = { id: string; body: string; nickname: string; createdAt: Date; hidden: boolean; reportCount: number; likeCount: number; parentId: string | null; post: { id: string; title: string } };

const fromPost = (p: PostRow): AdminItem => ({
  kind: "POST",
  id: p.id,
  title: p.title,
  body: p.body,
  nickname: p.nickname,
  createdAt: p.createdAt.toISOString(),
  hidden: p.hidden,
  reportCount: p.reportCount,
  reports: [],
  postId: p.id,
  postTitle: p.title,
  isReply: false,
  likeCount: p.likeCount,
  commentCount: p.commentCount,
});

const fromComment = (c: CommentRow): AdminItem => ({
  kind: "COMMENT",
  id: c.id,
  title: null,
  body: c.body,
  nickname: c.nickname,
  createdAt: c.createdAt.toISOString(),
  hidden: c.hidden,
  reportCount: c.reportCount,
  reports: [],
  postId: c.post.id,
  postTitle: c.post.title,
  isReply: c.parentId !== null,
  likeCount: c.likeCount,
  commentCount: null,
});

const byNewest = (a: { at: string }, b: { at: string }) => b.at.localeCompare(a.at);

export async function getAdminDashboard(): Promise<AdminDashboard> {
  await connection(); // request-time only: never prerender the clock
  const readAt = Date.now();
  const [reportedPosts, reportedComments, hiddenPosts, hiddenComments, recentPosts, recentComments] =
    await Promise.all([
      prisma.post.findMany({ where: { reportCount: { gt: 0 }, hidden: false }, select: postSelect, orderBy: { createdAt: "desc" }, take: LIMIT }),
      prisma.comment.findMany({ where: { reportCount: { gt: 0 }, hidden: false }, select: commentSelect, orderBy: { createdAt: "desc" }, take: LIMIT }),
      prisma.post.findMany({ where: { hidden: true }, select: postSelect, orderBy: { createdAt: "desc" }, take: LIMIT }),
      prisma.comment.findMany({ where: { hidden: true }, select: commentSelect, orderBy: { createdAt: "desc" }, take: LIMIT }),
      prisma.post.findMany({ select: postSelect, orderBy: { createdAt: "desc" }, take: LIMIT }),
      prisma.comment.findMany({ select: commentSelect, orderBy: { createdAt: "desc" }, take: LIMIT }),
    ]);

  const all = [
    ...[...reportedPosts, ...hiddenPosts, ...recentPosts].map(fromPost),
    ...[...reportedComments, ...hiddenComments, ...recentComments].map(fromComment),
  ];

  // Report reasons for every item on the page, in one query.
  const ids = (kind: AdminItem["kind"]) => [...new Set(all.filter((i) => i.kind === kind).map((i) => i.id))];
  const reports = await prisma.report.findMany({
    where: {
      OR: [
        { targetType: "POST", targetId: { in: ids("POST") } },
        { targetType: "COMMENT", targetId: { in: ids("COMMENT") } },
      ],
    },
    select: { targetType: true, targetId: true, reason: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  const reportsFor = new Map<string, AdminItem["reports"]>();
  for (const r of reports) {
    const key = `${r.targetType}:${r.targetId}`;
    const list = reportsFor.get(key) ?? [];
    list.push({ reason: r.reason, createdAt: r.createdAt.toISOString() });
    reportsFor.set(key, list);
  }
  const withReports = (items: AdminItem[]) =>
    items.map((i) => ({ ...i, reports: reportsFor.get(`${i.kind}:${i.id}`) ?? [] }));

  // Reported: most recently reported first. Hidden and recent: newest content first.
  const reported = withReports([...reportedPosts.map(fromPost), ...reportedComments.map(fromComment)])
    .map((i) => ({ i, at: i.reports[0]?.createdAt ?? i.createdAt }))
    .sort(byNewest)
    .map(({ i }) => i);
  const newestFirst = (items: AdminItem[]) =>
    withReports(items)
      .map((i) => ({ i, at: i.createdAt }))
      .sort(byNewest)
      .slice(0, LIMIT)
      .map(({ i }) => i);

  return {
    reported,
    hidden: newestFirst([...hiddenPosts.map(fromPost), ...hiddenComments.map(fromComment)]),
    recent: newestFirst([...recentPosts.map(fromPost), ...recentComments.map(fromComment)]),
    readAt,
  };
}
