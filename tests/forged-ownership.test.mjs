// Forged edit/delete requests against posts and comments owned by another
// anonymous identity must be refused and change nothing in the database.
//
// Runs against a running AraTalk server (dev or `npm start`) and the database
// in .env:
//   npm test                              (server at http://localhost:3000)
//   TEST_BASE_URL=http://localhost:3100 npm test
//
// The requests are real Server Action calls (see helpers.mjs), sent with a
// different browser's identity cookie. A control step sends the same requests
// as the real owner and expects them to succeed, so the refusals can't be a
// false pass from a malformed request.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { browser, hashOf, loadActionIds, randomIp, require } from "./helpers.mjs";

const { PrismaClient } = require("@prisma/client");
const MARK = "[forged-test]";
const NOT_YOURS = "You can only change your own posts and comments.";

const prisma = new PrismaClient();
const ip = randomIp();
const owner = browser(randomUUID(), ip);
const stranger = browser(randomUUID(), ip);
let ids; // action name → id, for the running server
let rows; // seeded ids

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
  ids = await loadActionIds(["deleteOwnComment", "deleteOwnPost", "editPost", "editComment"]);

  // Fresh (inside the 10-minute edit window), visible items owned by `owner`,
  // so a refusal can only come from the ownership check.
  const authorHash = hashOf(owner.uuid);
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
    where: { OR: [{ key: { contains: hashOf(owner.uuid) } }, { key: { contains: hashOf(stranger.uuid) } }] },
  });
  await prisma.$disconnect();
});

test("forged delete and edit requests for another identity's post and comment are refused", async () => {
  const route = `/post/${rows.post}`;
  const beforeState = await snapshot();

  // Forged deletes, sent by a different browser identity.
  const delPost = await stranger.action(ids, "deleteOwnPost", [rows.post], route);
  assert.deepEqual(delPost, { ok: false, error: NOT_YOURS }, "forged post delete");
  const delComment = await stranger.action(ids, "deleteOwnComment", [rows.comment], route);
  assert.deepEqual(delComment, { ok: false, error: NOT_YOURS }, "forged comment delete");

  // Forged edits.
  const editP = await stranger.action(ids, "editPost", [rows.post, {}, editForm(`${MARK} Hijacked title`, "Hijacked text.")], route);
  assert.equal(editP.ok, undefined, "forged post edit must not succeed");
  assert.equal(editP.error, NOT_YOURS, "forged post edit");
  const editC = await stranger.action(ids, "editComment", [rows.comment, `${MARK} Hijacked comment`], route);
  assert.deepEqual(editC, { ok: false, error: NOT_YOURS }, "forged comment edit");

  // Nothing changed.
  assert.deepEqual(await snapshot(), beforeState, "database unchanged after forged requests");

  // Control: the same requests from the real owner do go through, so the
  // refusals above came from the ownership check, not a malformed request.
  const ownEdit = await owner.action(ids, "editComment", [rows.comment, `${MARK} Owner's comment, edited`], route);
  assert.deepEqual(ownEdit, { ok: true, body: `${MARK} Owner's comment, edited` }, "owner edit (control)");
  const ownPostEdit = await owner.action(ids, "editPost", [rows.post, {}, editForm(`${MARK} Owner's post, edited`, "Owner's text, edited.")], route);
  assert.equal(ownPostEdit.ok, true, `owner post edit (control): ${JSON.stringify(ownPostEdit)}`);
  const ownDelete = await owner.action(ids, "deleteOwnComment", [rows.controlComment], route);
  assert.deepEqual(ownDelete, { ok: true }, "owner delete (control)");
  const afterControl = await snapshot();
  assert.equal(afterControl.post.title, `${MARK} Owner's post, edited`);
  assert.equal(afterControl.comment.body, `${MARK} Owner's comment, edited`);
  assert.equal(afterControl.commentsOnPost, 1);
  assert.equal(afterControl.post.commentCount, 1);
});
