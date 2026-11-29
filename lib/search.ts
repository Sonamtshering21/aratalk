import { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { connection } from "next/server";
import { z } from "zod";
import { isCrawler } from "./bots";
import { excerpt } from "./feed";
import { PAGE_SIZE, type FeedPage, type FeedPost } from "./feed-types";
import { hashedIp, readIdentityHash } from "./identity";
import { prisma } from "./prisma";
import { rateLimit } from "./rate-limit";
import { checkQuery, searchTerms, type QueryCheck } from "./search-query";

// Post search: titles and bodies, never comments, never hidden posts.
//
// A post matches when any of these hold:
// - full-text: every query word is a prefix of a word in the post, using the
//   'simple' config (no stemming or stop words, so "ema datshi", "suja" and
//   Dzongkha match as written). Index: post_search_vector(title, body).
// - the whole query appears inside the title or body (ILIKE, trigram index),
//   for partial words like "datsh".
// - the query is close to a word sequence in the title or body (pg_trgm `<%`,
//   word similarity ≥ 0.6, trigram index), for typos like "datsi".
// Ranked by relevance (full-text rank, title hits first, then similarity),
// then newest. One SQL statement per page; the query text is never stored.

const MAX_OFFSET = 500; // 25 pages; past that, refine the search
const SNIPPET_LEAD = 50;

const ts = (ms: number) => Prisma.sql`${new Date(ms).toISOString()}::timestamp`;

// Cursor: the moment page 1 was read (newer posts don't shift later pages) and the offset.
const cursorSchema = z.object({ t: z.number().int().nonnegative(), o: z.number().int().positive().max(MAX_OFFSET) });
type Cursor = z.infer<typeof cursorSchema>;
const encodeCursor = (c: Cursor) => Buffer.from(JSON.stringify(c)).toString("base64url");
function decodeCursor(raw: string | null | undefined): Cursor | null {
  if (!raw || raw.length > 200) return null;
  try {
    const parsed = cursorSchema.safeParse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

type Row = {
  id: string;
  title: string;
  body: string;
  nickname: string;
  likeCount: number;
  commentCount: number;
  viewCount: number;
  shareCount: number;
  createdAt: Date;
  likedByMe: boolean;
  sharedByMe: boolean;
};

/** The excerpt, moved to start just before the first matched word when that is far in. */
export function snippet(body: string, terms: string[]): string {
  const flat = body.replace(/\s+/g, " ").trim();
  const lower = flat.toLowerCase();
  let first = -1;
  for (const t of terms) {
    if (t.length < 2) continue;
    const i = lower.indexOf(t);
    if (i >= 0 && (first < 0 || i < first)) first = i;
  }
  if (first < 120) return excerpt(flat);
  const space = flat.lastIndexOf(" ", first - SNIPPET_LEAD);
  return `…${excerpt(flat.slice(space < 0 ? 0 : space + 1))}`;
}

async function searchPosts(q: string, rawCursor: string | null, viewer: string | null): Promise<FeedPage> {
  const cursor = decodeCursor(rawCursor);
  const readAt = cursor?.t ?? Date.now();
  const offset = cursor?.o ?? 0;
  const terms = searchTerms(q);

  // Terms hold only letters, marks and digits, so this is valid tsquery syntax.
  // One-letter words are left out: as prefixes ("a:*") they'd match nearly every
  // post. The whole query still matches literally through ILIKE.
  const ftsTerms = terms.filter((t) => t.length >= 2);
  const tsq = ftsTerms.length > 0 ? ftsTerms.map((t) => `${t}:*`).join(" & ") : null;
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const vector = Prisma.sql`post_search_vector(p."title", p."body")`;
  const ftsMatch = tsq ? Prisma.sql`${vector} @@ to_tsquery('simple', ${tsq})` : Prisma.sql`false`;
  const ftsRank = tsq ? Prisma.sql`ts_rank(${vector}, to_tsquery('simple', ${tsq}))` : Prisma.sql`0`;
  const me = viewer ?? "";

  const rows = await prisma.$queryRaw<Row[]>`
    SELECT p."id", p."title", p."body", p."nickname",
           p."likeCount", p."commentCount", p."viewCount", p."shareCount", p."createdAt",
           EXISTS (SELECT 1 FROM "Like" l WHERE l."postId" = p."id" AND l."userHash" = ${me}) AS "likedByMe",
           EXISTS (SELECT 1 FROM "PostShare" s WHERE s."postId" = p."id" AND s."userHash" = ${me}) AS "sharedByMe"
    FROM "Post" p
    WHERE p."hidden" = false
      AND p."createdAt" <= ${ts(readAt)}
      AND (${ftsMatch}
           OR p."title" ILIKE ${like} OR p."body" ILIKE ${like}
           OR ${q} <% p."title" OR ${q} <% p."body")
    ORDER BY (
        ${ftsRank} * 2
        + CASE WHEN p."title" ILIKE ${like} THEN 0.5 ELSE 0 END
        + word_similarity(${q}, p."title") * 0.4
        + word_similarity(${q}, p."body") * 0.2
      ) DESC, p."createdAt" DESC, p."id" DESC
    LIMIT ${PAGE_SIZE + 1} OFFSET ${offset}`;

  const page = rows.slice(0, PAGE_SIZE);
  const nextOffset = offset + PAGE_SIZE;
  const posts: FeedPost[] = page.map((r) => ({
    id: r.id,
    title: r.title,
    excerpt: snippet(r.body, terms),
    nickname: r.nickname,
    likeCount: r.likeCount,
    commentCount: r.commentCount,
    viewCount: r.viewCount,
    shareCount: r.shareCount,
    createdAt: r.createdAt.toISOString(),
    likedByMe: r.likedByMe,
    sharedByMe: r.sharedByMe,
  }));
  return {
    posts,
    nextCursor: rows.length > PAGE_SIZE && nextOffset <= MAX_OFFSET ? encodeCursor({ t: readAt, o: nextOffset }) : null,
    readAt,
  };
}

export type SearchOutcome =
  | { status: "ok"; q: string; page: FeedPage }
  | { status: "invalid"; check: Extract<QueryCheck, { ok: false }> }
  | { status: "limited"; q: string };

/**
 * Check the query, apply the rate limit and run the search.
 * Real browsers: 30 searches a minute per browser (10× that per IP). Crawlers
 * can view results but aren't counted, so they never write rate-limit rows.
 * Search terms are not logged or stored anywhere.
 */
export async function runSearch(rawQuery: unknown, rawCursor: string | null): Promise<SearchOutcome> {
  await connection(); // request-time only: never prerender the clock
  const check = checkQuery(rawQuery);
  if (!check.ok) return { status: "invalid", check };

  const [h, viewer] = await Promise.all([headers(), readIdentityHash()]);
  if (!isCrawler(h.get("user-agent"))) {
    const ip = await hashedIp();
    // First-time visitors may not have the browser cookie yet: count them by IP.
    if (!(await rateLimit("search", viewer ?? `ip:${ip}`, ip))) return { status: "limited", q: check.q };
  }
  return { status: "ok", q: check.q, page: await searchPosts(check.q, rawCursor, viewer) };
}
