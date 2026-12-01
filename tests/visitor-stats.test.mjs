// All-time visitors, through the real heartbeat (POST /api/presence).
// Needs a running server (npm run dev) and the database in .env: `npm test`.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { BASE, browser, hashOf, require } from "./helpers.mjs";

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const run = Math.floor(Math.random() * 200) + 20;
const visitor = browser(randomUUID(), `198.51.100.${run}`);
const crawler = browser(randomUUID(), `198.51.100.${run + 1}`, "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");
const hashes = [visitor, crawler].map((b) => hashOf(b.uuid));
const byHash = { userHash: { in: hashes } };

async function heartbeat(b) {
  let res;
  try {
    res = await b.post("/api/presence");
  } catch {
    assert.fail(`No AraTalk server at ${BASE}. Start one (npm run dev) or set TEST_BASE_URL.`);
  }
  assert.equal(res.status, 200, `presence HTTP ${res.status}`);
  const text = await res.text();
  assert.ok(!/[0-9a-f]{64}/.test(text), "no hashes in the presence response");
  return JSON.parse(text);
}

after(async () => {
  await prisma.allTimeVisitor.deleteMany({ where: byHash });
  await prisma.monthlyVisitor.deleteMany({ where: byHash });
  await prisma.presence.deleteMany({ where: byHash });
  await prisma.rateLimit.deleteMany({ where: { OR: hashes.map((h) => ({ key: { contains: h } })) } });
  await prisma.$disconnect();
});

test("all-time visitors: heartbeat adds a browser once; bots and pruning don't touch it", async () => {
  const stats = await heartbeat(visitor);
  for (const key of ["readingNow", "visitorsThisMonth", "visitorsAllTime"]) {
    assert.equal(typeof stats[key], "number", `${key} in the response`);
  }
  assert.ok(stats.visitorsAllTime >= stats.visitorsThisMonth, "all time ≥ this month");

  const first = await prisma.allTimeVisitor.findUnique({ where: { userHash: hashOf(visitor.uuid) } });
  assert.ok(first, "the heartbeat added the browser to AllTimeVisitor");

  // Pruning old months and idle presence rows (as recordHeartbeat's cleanup
  // does) leaves AllTimeVisitor alone; the next heartbeat keeps firstSeen.
  await prisma.monthlyVisitor.deleteMany({ where: byHash });
  await prisma.presence.deleteMany({ where: byHash });
  await heartbeat(visitor);
  const again = await prisma.allTimeVisitor.findUnique({ where: { userHash: hashOf(visitor.uuid) } });
  assert.equal(again?.firstSeen.getTime(), first.firstSeen.getTime(), "firstSeen unchanged, still one row");

  // Crawlers see the numbers but aren't counted.
  const botStats = await heartbeat(crawler);
  assert.equal(typeof botStats.visitorsAllTime, "number");
  assert.equal(await prisma.allTimeVisitor.count({ where: { userHash: hashOf(crawler.uuid) } }), 0, "bot not counted");
});
