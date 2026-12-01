-- CreateTable
CREATE TABLE "AllTimeVisitor" (
    "userHash" CHAR(64) NOT NULL,
    "firstSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AllTimeVisitor_pkey" PRIMARY KEY ("userHash")
);

-- Backfill (runs once, with this migration).
--
-- Who counts: browsers with a recorded visit, i.e. a heartbeat (MonthlyVisitor,
-- Presence) or a post view (PostView). All three skip bots and cookie-less
-- requests. Write tables (likes, posts, comments, reports, shares) are not used
-- to decide who counts: any real writer since the heartbeat launched already
-- has a heartbeat row, and the sample data from `npm run db:seed` writes likes,
-- posts and comments under made-up identities that never visited.
--
-- First seen: the earliest date for that browser anywhere in the database,
-- including its writes.
INSERT INTO "AllTimeVisitor" ("userHash", "firstSeen")
SELECT v."userHash", min(v."at")
FROM (
    SELECT "userHash", "createdAt" AS "at" FROM "MonthlyVisitor"
    UNION ALL SELECT "userHash", "lastSeen" FROM "Presence"
    UNION ALL SELECT "userHash", "createdAt" FROM "PostView"
    UNION ALL SELECT "userHash", "createdAt" FROM "Like"
    UNION ALL SELECT "userHash", "createdAt" FROM "CommentLike"
    UNION ALL SELECT "userHash", "createdAt" FROM "PostShare"
    UNION ALL SELECT "userHash", "createdAt" FROM "Report"
    UNION ALL SELECT "authorHash", "createdAt" FROM "Post"
    UNION ALL SELECT "authorHash", "createdAt" FROM "Comment"
) v
WHERE v."userHash" IN (
    SELECT "userHash" FROM "MonthlyVisitor"
    UNION SELECT "userHash" FROM "Presence"
    UNION SELECT "userHash" FROM "PostView"
)
GROUP BY v."userHash"
ON CONFLICT ("userHash") DO NOTHING;
