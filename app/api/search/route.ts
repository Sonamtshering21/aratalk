import type { NextRequest } from "next/server";
import { runSearch } from "@/lib/search";

/** GET /api/search?q=…&cursor=… — the next page of search results. */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const result = await runSearch(sp.get("q"), sp.get("cursor"));
  const headers = { "Cache-Control": "private, no-store" };
  if (result.status === "invalid") return Response.json({ error: result.check.reason }, { status: 400, headers });
  if (result.status === "limited") return Response.json({ error: "rate_limited" }, { status: 429, headers });
  return Response.json(result.page, { headers });
}
