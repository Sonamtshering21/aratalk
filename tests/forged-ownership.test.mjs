// Forged edit/delete requests against posts and comments owned by another
// anonymous identity must be refused and change nothing in the database.
//
// Runs against a running AraTalk server (dev or `npm start`) and the database
// in .env:
//   npm test                              (server at http://localhost:3000)
//   TEST_BASE_URL=http://localhost:3100 npm test
//
// The requests are real Server Action calls, built the way the browser builds
// them (action id from Next's manifest, arguments encoded with React's
// encodeReply), sent with a different browser's identity cookie. A control step
// sends the same requests as the real owner and expects them to succeed, so the
// refusals can't be a false pass from a malformed request.

import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import { after, before, test } from "node:test";

const require = createRequire(path.join(process.cwd(), "package.json"));
const { PrismaClient } = require("@prisma/client");
const { encodeReply } = require("next/dist/compiled/react-server-dom-turbopack/client.node.js");

const BASE = (process.env.TEST_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const SECRET = process.env.IDENTITY_SECRET;
const MARK = "[forged-test]";
const NOT_YOURS = "You can only change your own posts and comments.";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const ACTIONS = ["deleteOwnPost", "deleteOwnComment", "editPost", "editComment"];
// Dev and production builds use different action ids; try both.
const MANIFESTS = [".next/dev/server/server-reference-manifest.json", ".next/server/server-reference-manifest.json"];

const prisma = new PrismaClient();
const hashOf = (uuid) => createHash("sha256").update(uuid + SECRET).digest("hex");
// A random documentation-range IP per run, so rate limits from other runs don't interfere.
const ip = `198.51.100.${Math.floor(Math.random() * 250) + 1}`;

const owner = randomUUID();
const stranger = randomUUID();
let ids; // action name → id, for the running server
let rows; // seeded ids

/** Call a Server Action as the browser with this identity cookie. Returns the action's result. */
async function callAction(name, args, identity, routePostId) {
  const body = await encodeReply(args);
  const headers = {
    "Next-Action": ids[name],
    Accept: "text/x-component",
    Origin: BASE,
    Cookie: `aratalk_id=${identity}`,
    "User-Agent": UA,
    "x-forwarded-for": ip,
  };
  if (typeof body === "string") headers["Content-Type"] = "text/plain;charset=UTF-8";
  const res = await fetch(`${BASE}/post/${routePostId}`, { method: "POST", headers, body, signal: AbortSignal.timeout(30_000) });
  const text = await res.text();
  assert.equal(res.status, 200, `${name}: HTTP ${res.status} ${text.slice(0, 120)}`);
  // The result is one line of the RSC response: `<n>:{"ok":…}`.
  for (const line of text.split("\n")) {
    const json = line.slice(line.indexOf(":") + 1);
    if (!json.startsWith("{")) continue;
    try {
      const value = JSON.parse(json);
      if (value && typeof value === "object" && "ok" in value) return value;
      if (value && typeof value === "object" && "error" in value && !("a" in value)) return value;
    } catch {
      // not the result line
    }
  }
  assert.fail(`${name}: no result in response: ${text.slice(0, 200)}`);
}

const editForm = (title, body) => {
  const fd = new FormData();
  fd.set("title", title);
  fd.set("body", body);
  return fd;
};

/** Everything a forged request could change, for before/after comparison (no hashes, so none get printed). */
async function snapshot() {
  const [post, comment, commentsOnPost] = await Promise.all([
    prisma.post.findUnique({
      where: { id: rows.post },
      select: { title: true, body: true, editedAt: true, hidden: true, commentCount: true },
    }),
    prisma.comment.findUnique({
      where: { id: rows.comment },
      select: { body: true, editedAt: true, hidden: true },
    }),
    prisma.comment.count({ where: { postId: rows.post } }),
  ]);
  return { post, comment, commentsOnPost };
}

before(async () => {
  assert.ok(SECRET, "IDENTITY_SECRET must be set (run with --env-file=.env)");

  // Find the manifest whose action ids this server knows (unknown ids get x-nextjs-action-not-found).
  for (const file of MANIFESTS) {
    let manifest;
    try {
      manifest = require(path.join(process.cwd(), file));
    } catch {
      continue;
    }
    const found = Object.fromEntries(
      Object.entries(manifest.node)
        .filter(([, v]) => ACTIONS.includes(v.exportedName))
        .map(([id, v]) => [v.exportedName, id]),
    );
    if (ACTIONS.some((a) => !found[a])) continue;
    const probe = await fetch(`${BASE}/post/probe`, {
      method: "POST",
      headers: { "Next-Action": found.deleteOwnComment, Accept: "text/x-component", Origin: BASE, "Content-Type": "text/plain;charset=UTF-8", "User-Agent": UA },
      body: '["probe"]',
    }).catch(() => null);
    assert.ok(probe, `No AraTalk server at ${BASE}. Start one (npm run dev) or set TEST_BASE_URL.`);
    if (!probe.headers.get("x-nextjs-action-not-found")) {
      ids = found;
      break;
    }
  }
  assert.ok(ids, `The server at ${BASE} doesn't match the local build. Rebuild or restart it.`);

  // Fresh (inside the 10-minute edit window), visible items owned by `owner`,
  // so a refusal can only come from the ownership check.
  const authorHash = hashOf(owner);
  const post = await prisma.post.create({
    data: { title: `${MARK} Owner's post`, body: "Owner's text.", nickname: "Anonymous Yak", authorHash, commentCount: 2 },
  });
  const comment = await prisma.comment.create({
    data: { postId: post.id, body: `${MARK} Owner's comment`, nickname: "Anonymous Yak", authorHash },
  });
  const controlComment = await prisma.comment.create({
    data: { postId: post.id, body: `${MARK} Owner's second comment`, nickname: "Anonymous Yak", authorHash },
  });
  rows = { post: post.id, comment: comment.id, controlComment: controlComment.id };
});

after(async () => {
  await prisma.post.deleteMany({ where: { title: { startsWith: MARK } } });
  await prisma.rateLimit.deleteMany({
    where: { OR: [{ key: { contains: hashOf(owner) } }, { key: { contains: hashOf(stranger) } }] },
  });
  await prisma.$disconnect();
});

test("forged delete and edit requests for another identity's post and comment are refused", async () => {
  const beforeState = await snapshot();

  // Forged deletes, sent by a different browser identity.
  const delPost = await callAction("deleteOwnPost", [rows.post], stranger, rows.post);
  assert.deepEqual(delPost, { ok: false, error: NOT_YOURS }, "forged post delete");
  const delComment = await callAction("deleteOwnComment", [rows.comment], stranger, rows.post);
  assert.deepEqual(delComment, { ok: false, error: NOT_YOURS }, "forged comment delete");

  // Forged edits.
  const editP = await callAction("editPost", [rows.post, {}, editForm(`${MARK} Hijacked title`, "Hijacked text.")], stranger, rows.post);
  assert.equal(editP.ok, undefined, "forged post edit must not succeed");
  assert.equal(editP.error, NOT_YOURS, "forged post edit");
  const editC = await callAction("editComment", [rows.comment, `${MARK} Hijacked comment`], stranger, rows.post);
  assert.deepEqual(editC, { ok: false, error: NOT_YOURS }, "forged comment edit");

  // Nothing changed.
  assert.deepEqual(await snapshot(), beforeState, "database unchanged after forged requests");

  // Control: the same requests from the real owner do go through, so the
  // refusals above came from the ownership check, not a malformed request.
  const ownEdit = await callAction("editComment", [rows.comment, `${MARK} Owner's comment, edited`], owner, rows.post);
  assert.deepEqual(ownEdit, { ok: true, body: `${MARK} Owner's comment, edited` }, "owner edit (control)");
  const ownPostEdit = await callAction("editPost", [rows.post, {}, editForm(`${MARK} Owner's post, edited`, "Owner's text, edited.")], owner, rows.post);
  assert.equal(ownPostEdit.ok, true, `owner post edit (control): ${JSON.stringify(ownPostEdit)}`);
  const ownDelete = await callAction("deleteOwnComment", [rows.controlComment], owner, rows.post);
  assert.deepEqual(ownDelete, { ok: true }, "owner delete (control)");
  const afterControl = await snapshot();
  assert.equal(afterControl.post.title, `${MARK} Owner's post, edited`);
  assert.equal(afterControl.comment.body, `${MARK} Owner's comment, edited`);
  assert.equal(afterControl.commentsOnPost, 1);
  assert.equal(afterControl.post.commentCount, 1);
});
