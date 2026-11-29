import { NextResponse, type NextRequest } from "next/server";
import { adminCookieName, adminEnabled, verifyAdminToken } from "@/lib/admin-session";
import { IDENTITY_COOKIE, isValidIdentityValue, newIdentityCookie } from "@/lib/identity-cookie";
import { prisma } from "@/lib/prisma";

// Runs before every page request (not static files or /api):
// 1. Issues the anonymous browser id cookie on the first page load. Writes
//    require it and never create it, so cookie-less scripts are ignored.
// 2. Returns a real 404 for missing or hidden posts. With Cache Components the
//    page shell streams with a 200 before the post is loaded, so notFound()
//    inside the page can't change the status. It's one primary-key lookup, and
//    only for full page loads: in-app navigations, prefetches and server
//    actions skip it (the page's own notFound() covers them, status unused).
// 3. Hides the admin area: every /admin path answers the normal 404 page unless
//    the admin session cookie is valid. Only /admin/login renders without one,
//    and only when ADMIN_PASSWORD is configured. No database access.

export const config = {
  // PWA files (sw.js, the manifest, install icons) are static: no cookie or checks needed.
  matcher: ["/((?!_next/|api/|icon|icons/|brand/|apple-icon|favicon|robots\\.txt|sitemap\\.xml|sw\\.js|manifest\\.webmanifest).*)"],
};

const POST_PATH = /^\/post\/([^/]+)\/?$/;
const ADMIN_PATH = /^\/admin(?:\/|$)/;
const ADMIN_LOGIN_PATH = /^\/admin\/login\/?$/;
// Rewrite to a path no route matches: Next renders app/not-found.tsx with 404.
const NOT_FOUND_PATH = "/__not-found";

/**
 * A full document load, as opposed to an in-app navigation, a link prefetch or a
 * server action. Next.js strips its `rsc`/prefetch headers before Proxy runs,
 * but client navigations and prefetches still carry `next-url`, and browsers
 * mark real page loads with `sec-fetch-dest: document`. Crawlers send neither
 * fetch-metadata header, so they still get the real 404.
 */
function isDocumentRead(request: NextRequest): boolean {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  const h = request.headers;
  if (h.has("next-url")) return false;
  const dest = h.get("sec-fetch-dest");
  return dest === null || dest === "document";
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next();

  const { pathname } = request.nextUrl;

  if (ADMIN_PATH.test(pathname)) {
    const allowed = ADMIN_LOGIN_PATH.test(pathname)
      ? adminEnabled()
      : verifyAdminToken(request.cookies.get(adminCookieName())?.value, Date.now());
    // Checked on every request (pages, navigations and server actions alike).
    const res = allowed
      ? NextResponse.next()
      : NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url), { status: 404 });
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  }

  const match = isDocumentRead(request) ? POST_PATH.exec(pathname) : null;
  if (match) {
    const id = decodeURIComponent(match[1] ?? "");
    const post =
      id.length > 0 && id.length <= 40
        ? await prisma.post.findFirst({ where: { id, hidden: false }, select: { id: true } })
        : null;
    if (!post) {
      response = NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url), { status: 404 });
    }
  }

  const isRead = request.method === "GET" || request.method === "HEAD";
  if (isRead && !isValidIdentityValue(request.cookies.get(IDENTITY_COOKIE)?.value)) {
    response.cookies.set(newIdentityCookie());
  }
  return response;
}
