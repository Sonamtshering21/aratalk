import type { NextRequest } from "next/server";
import { MAX_SAVED } from "@/lib/bookmarks";
import { getPostsByIds } from "@/lib/feed";

const ID_RE = /^[a-z0-9]{1,40}$/;

/**
 * GET /api/posts/by-ids?ids=a,b,c → the visible posts among them, in that
 * order, as feed cards. Used once when /saved opens (saved ids live in the
 * browser). Ids not returned were deleted or hidden.
 */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("ids") ?? "";
  const ids = [...new Set(raw.split(",").filter((id) => ID_RE.test(id)))].slice(0, MAX_SAVED);
  const page = ids.length > 0 ? await getPostsByIds(ids) : { posts: [], readAt: Date.now() };
  const found = new Set(page.posts.map((p) => p.id));
  return Response.json(
    { ...page, missing: ids.filter((id) => !found.has(id)) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
