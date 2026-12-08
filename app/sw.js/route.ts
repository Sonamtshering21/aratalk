// GET /sw.js — the service worker.
//
// Served from a route (not public/) so each deploy gets a new VERSION: the
// browser re-checks /sw.js on every visit (next.config.ts sends no-cache), sees
// the changed file, installs it and drops the old caches.
//
// What it caches: the offline page and static, content-hashed assets only
// (/_next/static, icons, the manifest). Pages are always loaded from the
// network (they hold per-browser data such as likes and the notification
// count); API routes, Server Actions (POST), admin and every other request
// pass straight through and are never cached.

// Bump ASSETS_REV when cached files change outside a deploy id (e.g. new
// icons), so even local/self-hosted builds replace their caches.
const ASSETS_REV = "3"; // 3: new palette (manifest colours)
const VERSION = `${ASSETS_REV}-${process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? "local"}`;

const SOURCE = String.raw`
const VERSION = ${JSON.stringify(VERSION)};
const SHELL = "aratalk-shell-" + VERSION;
const STATIC = "aratalk-static-" + VERSION;
const OFFLINE = "/offline";
const PRECACHE = [OFFLINE, "/manifest.webmanifest", "/icon.png", "/apple-icon.png", "/icons/logo-192.png", "/icons/logo-512.png"];
const MAX_STATIC = 150;

const isStatic = (url) =>
  url.pathname.startsWith("/_next/static/") ||
  url.pathname.startsWith("/icons/") ||
  url.pathname === "/icon.png" ||
  url.pathname === "/apple-icon.png" ||
  url.pathname === "/manifest.webmanifest";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL);
      // credentials: "omit": the cached offline page carries no cookie, so no
      // per-browser data (like the notification count) ends up in the cache.
      const responses = await Promise.all(
        PRECACHE.map((path) => fetch(path, { credentials: "omit", cache: "reload" })),
      );
      await Promise.all(responses.map((res, i) => (res.ok ? shell.put(PRECACHE[i], res.clone()) : null)));
      // The offline page's own CSS/JS, so it renders styled without a network.
      const html = responses[0].ok ? await responses[0].text() : "";
      const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)]+/g) || [])];
      const staticCache = await caches.open(STATIC);
      await Promise.all(assets.map((a) => staticCache.add(a).catch(() => {})));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("aratalk-") && key !== SHELL && key !== STATIC) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

async function trim(cache) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_STATIC))) await cache.delete(key);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return; // Server Actions and other writes: untouched
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Pages: always the network. Offline, show the offline page instead.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => (await caches.match(OFFLINE)) || Response.error()));
    return;
  }

  // Content-hashed static files: cache first (they never change under a URL).
  if (isStatic(url) && !url.search) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        const res = await fetch(request);
        if (res.ok && res.type === "basic") {
          const cache = await caches.open(STATIC);
          await cache.put(request, res.clone());
          void trim(cache);
        }
        return res;
      })(),
    );
  }
  // Everything else (API routes, page data, admin): straight to the network.
});
`;

export function GET() {
  return new Response(SOURCE, {
    headers: { "Content-Type": "application/javascript; charset=utf-8" },
  });
}
