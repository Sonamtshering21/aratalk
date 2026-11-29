// Shared helpers for tests that call the running AraTalk server like a browser.
// Server Actions are called the way the browser calls them: the action id from
// Next's manifest and arguments encoded with React's encodeReply.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

export const require = createRequire(path.join(process.cwd(), "package.json"));
const { encodeReply } = require("next/dist/compiled/react-server-dom-turbopack/client.node.js");

export const BASE = (process.env.TEST_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
// Dev and production builds use different action ids; the server tells us which it knows.
const MANIFESTS = [".next/dev/server/server-reference-manifest.json", ".next/server/server-reference-manifest.json"];

/** sha256(browser id + IDENTITY_SECRET): what the server stores for that browser. */
export function hashOf(uuid) {
  assert.ok(process.env.IDENTITY_SECRET, "IDENTITY_SECRET must be set (run with --env-file=.env)");
  return createHash("sha256").update(uuid + process.env.IDENTITY_SECRET).digest("hex");
}

/**
 * Action name → id for the running server (dev or production build).
 * A dev server compiles routes on first request, so they are requested first
 * (POST for the post page: the proxy only 404s unknown posts on GET), then the
 * manifests are read fresh from disk.
 */
export async function loadActionIds(names) {
  const warm = [
    fetch(`${BASE}/post/warm-up`, { method: "POST", headers: { "User-Agent": UA, Origin: BASE } }),
    fetch(`${BASE}/notifications`, { headers: { "User-Agent": UA } }),
  ];
  const reachable = (await Promise.allSettled(warm)).some((r) => r.status === "fulfilled");
  assert.ok(reachable, `No AraTalk server at ${BASE}. Start one (npm run dev) or set TEST_BASE_URL.`);

  for (const file of MANIFESTS) {
    let manifest;
    try {
      manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), file), "utf8"));
    } catch {
      continue;
    }
    const found = Object.fromEntries(
      Object.entries(manifest.node)
        .filter(([, v]) => names.includes(v.exportedName))
        .map(([id, v]) => [v.exportedName, id]),
    );
    if (names.some((n) => !found[n])) continue;
    const probe = await fetch(`${BASE}/post/probe`, {
      method: "POST",
      headers: { "Next-Action": found[names[0]], Accept: "text/x-component", Origin: BASE, "Content-Type": "text/plain;charset=UTF-8", "User-Agent": UA },
      body: "[]",
    }).catch(() => null);
    assert.ok(probe, `No AraTalk server at ${BASE}. Start one (npm run dev) or set TEST_BASE_URL.`);
    if (!probe.headers.get("x-nextjs-action-not-found")) return found;
  }
  assert.fail(`The server at ${BASE} doesn't match the local build. Rebuild or restart it.`);
}

/** A browser: identity cookie, its own IP, and a user-agent. */
export function browser(uuid, ip, userAgent = UA) {
  const headers = { Cookie: `aratalk_id=${uuid}`, "User-Agent": userAgent, "x-forwarded-for": ip, Origin: BASE };
  return {
    uuid,
    headers,
    /** Call a Server Action; returns its result value. */
    async action(ids, name, args, route = "/") {
      const body = await encodeReply(args);
      const h = { ...headers, "Next-Action": ids[name], Accept: "text/x-component" };
      if (typeof body === "string") h["Content-Type"] = "text/plain;charset=UTF-8";
      const res = await fetch(`${BASE}${route}`, { method: "POST", headers: h, body, signal: AbortSignal.timeout(30_000) });
      const text = await res.text();
      assert.equal(res.status, 200, `${name}: HTTP ${res.status} ${text.slice(0, 120)}`);
      return parseActionResult(name, text);
    },
    get(pathname) {
      return fetch(`${BASE}${pathname}`, { headers, signal: AbortSignal.timeout(30_000) });
    },
    post(pathname, init = {}) {
      return fetch(`${BASE}${pathname}`, { method: "POST", ...init, headers: { ...headers, ...init.headers }, signal: AbortSignal.timeout(30_000) });
    },
  };
}

/** The action's return value is one line of the RSC response: `<n>:{…}`. */
function parseActionResult(name, text) {
  for (const line of text.split("\n")) {
    const json = line.slice(line.indexOf(":") + 1);
    if (!json.startsWith("{")) continue;
    try {
      const value = JSON.parse(json);
      // Every action under test answers with `ok` and/or `error`; other lines
      // are React metadata (and debug info in dev).
      if (value && typeof value === "object" && ("ok" in value || "error" in value)) return value;
    } catch {
      // not the result line
    }
  }
  assert.fail(`${name}: no result in response: ${text.slice(0, 200)}`);
}

/** A random documentation-range IP, so rate limits from other runs don't interfere. */
export const randomIp = () => `198.51.100.${Math.floor(Math.random() * 250) + 1}`;
