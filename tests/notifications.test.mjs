// Notifications end to end, through the real Server Actions and API routes.
// Needs a running server (npm run dev) and the database in .env: `npm test`.
//
// Who's who: `owner` wrote the post and a comment; others comment, reply and
// like. Every browser has its own identity and IP, so per-browser rate limits
// (e.g. one comment per 20 s) don't get in the way.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { browser, hashOf, loadActionIds, require } from "./helpers.mjs";

const { PrismaClient } = require("@prisma/client");
const MARK = "[notify-test]";
const prisma = new PrismaClient();
const run = Math.floor(Math.random() * 200) + 20;
let n = 0;
// Each browser gets its own IP in a range picked per run, so IP limits don't collide.
const someone = (ua) => browser(randomUUID(), `203.0.113.${run + (n++ % 30)}`, ua);
const owner = someone();
const [alice, bob, carol, dave] = [someone(), someone(), someone(), someone()];
const everyone = [owner, alice, bob, carol, dave];
let ids;
let post; // owner's post
let ownComment; // owner's comment on it
let route;

const commentForm = (body) => {
  const fd = new FormData();
  fd.set("body", body);
  return fd;
};
const ownerNotifications = () =>
  prisma.notification.findMany({
    where: { recipientHash: hashOf(owner.uuid) },
    select: { type: true, commentId: true, actorNickname: true, readAt: true },
    orderBy: { createdAt: "asc" },
  });
async function heartbeatUnread(b) {
  const res = await b.post("/api/presence");
  assert.equal(res.status, 200, `presence HTTP ${res.status}`);
  const body = await res.json();
  assert.ok(!JSON.stringify(body).match(/[0-9a-f]{64}/), "no hashes in presence response");
  return body.unread;
}

before(async () => {
  ids = await loadActionIds([
    "addComment",
    "toggleLike",
    "toggleCommentLike",
    "reportContent",
    "deleteOwnComment",
    "markNotificationRead",
    "markAllNotificationsRead",
  ]);
  post = await prisma.post.create({
    data: { title: `${MARK} Owner's post`, body: "Hello.", nickname: "Anonymous Yak", authorHash: hashOf(owner.uuid), commentCount: 1 },
  });
  ownComment = await prisma.comment.create({
    data: { postId: post.id, body: `${MARK} Owner's comment`, nickname: "Anonymous Yak", authorHash: hashOf(owner.uuid) },
  });
  route = `/post/${post.id}`;
});

after(async () => {
  await prisma.post.deleteMany({ where: { title: { startsWith: MARK } } });
  await prisma.rateLimit.deleteMany({ where: { OR: everyone.map((b) => ({ key: { contains: hashOf(b.uuid) } })) } });
  await prisma.presence.deleteMany({ where: { userHash: { in: everyone.map((b) => hashOf(b.uuid)) } } });
  await prisma.monthlyVisitor.deleteMany({ where: { userHash: { in: everyone.map((b) => hashOf(b.uuid)) } } });
  await prisma.allTimeVisitor.deleteMany({ where: { userHash: { in: everyone.map((b) => hashOf(b.uuid)) } } });
  await prisma.$disconnect();
});

test("notifications: comments, replies, grouped likes, read state, cleanup", async (t) => {
  await t.test("comment on your post notifies you; your own comment doesn't", async () => {
    const r = await alice.action(ids, "addComment", [post.id, null, {}, commentForm(`${MARK} Alice comments`)], route);
    assert.equal(r.ok, true, JSON.stringify(r));
    const own = await owner.action(ids, "addComment", [post.id, null, {}, commentForm(`${MARK} Owner comments too`)], route);
    assert.equal(own.ok, true, JSON.stringify(own));
    const list = await ownerNotifications();
    assert.equal(list.length, 1);
    assert.equal(list[0].type, "COMMENT");
    assert.equal(await prisma.notification.count({ where: { recipientHash: hashOf(alice.uuid) } }), 0, "actor isn't notified");
  });

  await t.test("a reply to your comment notifies you once (not also as a post comment)", async () => {
    const r = await bob.action(ids, "addComment", [post.id, ownComment.id, {}, commentForm(`${MARK} Bob replies`)], route);
    assert.equal(r.ok, true, JSON.stringify(r));
    const list = await ownerNotifications();
    assert.deepEqual(list.map((x) => x.type), ["COMMENT", "REPLY"]);
  });

  await t.test("likes are grouped; your own like and unliking don't count", async () => {
    for (const b of [alice, bob, carol, owner]) {
      const r = await b.action(ids, "toggleLike", [post.id], route);
      assert.equal(r.liked, true, JSON.stringify(r));
    }
    assert.equal((await ownerNotifications()).filter((x) => x.type === "POST_LIKE").length, 3, "3 likers, not the owner");
    await bob.action(ids, "toggleLike", [post.id], route); // unlike
    assert.equal((await ownerNotifications()).filter((x) => x.type === "POST_LIKE").length, 2, "unlike takes it back");
    await carol.action(ids, "toggleCommentLike", [ownComment.id], route);
    assert.equal((await ownerNotifications()).filter((x) => x.type === "COMMENT_LIKE").length, 1);
  });

  await t.test("unread count rides on the heartbeat and the page load; the page groups likes", async () => {
    // COMMENT, REPLY, POST_LIKE (group of 2), COMMENT_LIKE
    assert.equal(await heartbeatUnread(owner), 4);
    assert.equal(await heartbeatUnread(dave), 0, "others have none");
    const html = await (await owner.get("/notifications")).text();
    assert.match(html, /2 people/, "likes grouped");
    assert.match(html, /aria-label="Notifications, 4 unread"/, "bell count on page load");
    assert.ok(!/[0-9a-f]{64}/.test(html), "no hashes in the page");
  });

  await t.test("opening an item marks it read; a new like makes the group unread again", async () => {
    const read = await owner.action(ids, "markNotificationRead", [`L:POST_LIKE:${post.id}:`], "/notifications");
    assert.deepEqual(read, { ok: true, unread: 3 });
    await dave.action(ids, "toggleLike", [post.id], route);
    assert.equal(await heartbeatUnread(owner), 4);
    // Someone else's key can't touch your rows: dave marking owner's group does nothing.
    await dave.action(ids, "markNotificationRead", [`L:POST_LIKE:${post.id}:`], "/notifications");
    assert.equal(await heartbeatUnread(owner), 4);
  });

  await t.test("mark all as read", async () => {
    assert.deepEqual(await owner.action(ids, "markAllNotificationsRead", [], "/notifications"), { ok: true, unread: 0 });
    assert.ok((await ownerNotifications()).every((x) => x.readAt !== null));
  });

  await t.test("deleting or hiding a comment removes its notifications", async () => {
    // Bob deletes his reply: the REPLY notification goes with it (cascade).
    const reply = await prisma.comment.findFirst({ where: { body: `${MARK} Bob replies` }, select: { id: true } });
    assert.deepEqual(await bob.action(ids, "deleteOwnComment", [reply.id], route), { ok: true });
    assert.equal((await ownerNotifications()).filter((x) => x.type === "REPLY").length, 0);

    // Alice's comment is reported 5 times and auto-hidden: its COMMENT notification goes.
    const alices = await prisma.comment.findFirst({ where: { body: `${MARK} Alice comments` }, select: { id: true } });
    const reporters = [someone(), someone(), someone(), someone(), someone()];
    everyone.push(...reporters);
    for (const r of reporters) {
      const res = await r.action(ids, "reportContent", [{ targetType: "COMMENT", targetId: alices.id }], route);
      assert.equal(res.ok, true, JSON.stringify(res));
    }
    assert.equal((await prisma.comment.findUnique({ where: { id: alices.id }, select: { hidden: true } })).hidden, true);
    assert.equal((await ownerNotifications()).filter((x) => x.type === "COMMENT").length, 0);
  });

  await t.test("a post hidden by reports takes all its notifications with it", async () => {
    assert.ok((await ownerNotifications()).length > 0, "has some to remove");
    const reporters = [someone(), someone(), someone(), someone(), someone()];
    everyone.push(...reporters);
    for (const r of reporters) {
      const res = await r.action(ids, "reportContent", [{ targetType: "POST", targetId: post.id }], route);
      assert.equal(res.ok, true, JSON.stringify(res));
    }
    assert.equal((await prisma.post.findUnique({ where: { id: post.id }, select: { hidden: true } })).hidden, true);
    assert.equal((await ownerNotifications()).length, 0);
    // Un-hide it again for the last check.
    await prisma.post.update({ where: { id: post.id }, data: { hidden: false, reportCount: 0 } });
  });

  await t.test("crawlers can't create notifications", async () => {
    const bot = someone("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");
    everyone.push(bot);
    const before = (await ownerNotifications()).length;
    const r = await bot.action(ids, "toggleLike", [post.id], route);
    assert.equal(r.ok, false);
    assert.equal((await ownerNotifications()).length, before);
  });
});
