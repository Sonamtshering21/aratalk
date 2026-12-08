# AraTalk 🍶

**No names. No shame. Just talk!**

AraTalk is a simple, anonymous, text-only discussion space for Bhutan. The name comes from Ara, the traditional drink shared among friends.

Built with Next.js 16 (App Router, Cache Components), Tailwind CSS 4, Prisma 6 and PostgreSQL.

## Setup

1. Install dependencies (this also generates the Prisma client):

   ```bash
   npm install
   ```

2. Create the database in your local PostgreSQL:

   ```bash
   createdb -U postgres aratalk
   ```

3. Copy `.env.example` to `.env` (it is git-ignored) and fill it in:

   ```env
   DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/aratalk?schema=public"
   DIRECT_URL="${DATABASE_URL}"
   IDENTITY_SECRET="a-long-random-string"
   ```

4. Run the migrations, seed sample posts and start the dev server:

   ```bash
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

   Open http://localhost:3000.

## Environment variables

| Variable          | Purpose                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`    | PostgreSQL connection string used by the app. On Neon, use the pooled one.                                      |
| `DIRECT_URL`      | Direct (non-pooled) connection string used by `prisma migrate`. Locally, `"${DATABASE_URL}"` is fine.           |
| `IDENTITY_SECRET` | Salts the anonymous identity hash; at least 32 characters in production. Changing it gives every visitor a new identity. |
| `ADMIN_PASSWORD`  | Password for the private moderation page (`/admin/login`), 24+ characters. Leave it unset to switch the admin area off. Changing it signs out every admin session. |
| `NEXT_PUBLIC_SITE_URL`| Optional: public address used in share links and link previews. Defaults to `https://aratalk.vercel.app`; set it if you add a custom domain (it is baked in at build time, so redeploy after changing it). |
| `DATABASE_POOL_SIZE`| Optional: database connections per server instance (default 5). |
| `SEED_EXTRA_POSTS`| Optional, seed only: adds filler posts.                                                                         |

In production the server refuses to start if `DATABASE_URL` or `IDENTITY_SECRET` is missing (see `instrumentation.ts`).

Generate a secret with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

## Commands

| Command              | What it does                                             |
| -------------------- | -------------------------------------------------------- |
| `npm run dev`        | Start the dev server                                     |
| `npm run db:migrate` | Create and apply Prisma migrations (`prisma migrate dev`) |
| `npm run db:seed`    | Wipe the data and insert the sample posts. Add `SEED_EXTRA_POSTS=60` to also insert filler posts for trying infinite scroll |
| `npm run db:studio`  | Browse the database in Prisma Studio                     |
| `npm run build`      | Production build                                         |
| `npm start`          | Run the production build                                 |
| `npm run lint`       | ESLint                                                   |
| `npm test`           | Run the tests in `tests/` (forged edits/deletes, notifications) against a running server (`npm run dev` first; `TEST_BASE_URL` for another address). They use the database in `.env` and clean up after themselves |

`npm run vercel-build` runs `prisma migrate deploy` and then `next build`. Vercel runs it automatically.

## Deploy to Vercel + Neon

1. **Create the database.** In [Neon](https://neon.tech), create a project and a database named `aratalk`. From **Connection Details**, copy two strings:
   - the **pooled** connection string (its host contains `-pooler`), for `DATABASE_URL`;
   - the **direct** connection string (pooling turned off), for `DIRECT_URL`.

   Both should end in `?sslmode=require`.
2. **Import the repo in Vercel.** Choose **Add New → Project** and pick this GitHub repo. The framework is detected as Next.js; keep the default build settings, since Vercel runs the `vercel-build` script.
3. **Set environment variables.** Under **Settings → Environment Variables**, add these for **Production**:

   | Name              | Value                                                                    |
   | ----------------- | ------------------------------------------------------------------------ |
   | `DATABASE_URL`    | Neon pooled connection string                                            |
   | `DIRECT_URL`      | Neon direct connection string                                            |
   | `IDENTITY_SECRET` | New random value: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
   | `ADMIN_PASSWORD`  | Another new random value, 24+ characters: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Keep it in a password manager. |

   Use a different `IDENTITY_SECRET` from local development. For **Preview** deployments, either leave these unset or point them at a separate Neon branch. Every build runs `prisma migrate deploy`, so previews that share production's variables migrate the production database.
4. **Deploy.** The build applies pending migrations to Neon, then builds the app.
5. **Seed (optional, once, empty database only).** The seed wipes every table before inserting sample posts, so never run it against a database with real content. From your machine:

   ```bash
   DATABASE_URL="<neon direct url>" DIRECT_URL="<neon direct url>" npm run db:seed
   ```

   On Windows PowerShell, set the variables first: `$env:DATABASE_URL="..."; $env:DIRECT_URL="..."; npm run db:seed`.

### Performance

- **Region:** functions run in `sin1` (Singapore, set in `vercel.json`), next to the Neon database. Keep the Neon project in Singapore too; otherwise every query crosses an ocean.
- **Connections:** `DATABASE_URL` must be Neon's **pooled** connection string (host contains `-pooler`). The app adds `connection_limit=5`, `pool_timeout=15`, `connect_timeout=15` (Neon wakes from scale-to-zero) and `pgbouncer=true` for pooled hosts, unless the URL sets them. Production logs a warning if the direct host is used.
- **Few round trips:**
  - Feed pages are one SQL query each, and ranked tabs write nothing until you scroll to page 2.
  - The post page loads the post and its first comments in parallel, each in one query (Prisma `relationJoins`).
  - Likes, shares and view batches are single statements.
  - `proxy.ts` only queries the database for full page loads of `/post/[id]`, not for in-app navigation, prefetches or form actions.
- **Instant feedback:** switching tabs or ranges highlights the new tab and shows skeleton cards immediately while the data loads.

### What's production-ready

- **Shared state lives in Postgres.** Rate limits and ranked-feed snapshots are stored there, so they work across serverless instances. Expired rows are pruned occasionally.
- **Identity cookie.** It is `httpOnly`, `sameSite=lax`, and `secure` in production.
- **Security headers.** These are set in `next.config.ts`: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY` and `Permissions-Policy`.
- **Missing or hidden posts return a real `404`.** Cache Components streams the page shell with a `200` before the page knows the post is gone, so `proxy.ts` checks the post id first.

## Admin moderation page

A private page for one moderator; there are no user accounts.

- **Log in** at `/admin/login` with `ADMIN_PASSWORD`. It isn't linked anywhere, so bookmark it. A successful login sets an `httpOnly`, `sameSite=strict` session cookie (`secure` and `__Host-` prefixed in production), signed with `IDENTITY_SECRET`, that expires after 12 hours. **Log out** is at the top of the page.
- **Hidden from everyone else:** without a valid session, `/admin` and every path under it (apart from the login page) return the site's normal 404 page with a real `404` status. If `ADMIN_PASSWORD` is unset or shorter than 24 characters, the login page returns 404 too. All `/admin` responses send `X-Robots-Tag: noindex` and are never cached.
- **Login limit:** 5 attempts per 15 minutes per IP, right or wrong.
- **Sections:** *Reported* (visible items with at least one report, with each report's reason), *Hidden* (auto-hidden after 5 reports, or hidden by you) and *Recent* (the latest 50 posts and comments).
- **Actions:** *Hide*, *Unhide*, *Dismiss reports* (deletes the reports, resets the count and makes the item visible) and *Delete* (asks for confirmation; deleting a post also deletes its comments, and deleting a comment deletes its replies).
- **Privacy:** the page shows only nickname, text, time and report reasons. Author and reporter hashes, IPs and cookies are never loaded into it.

## How it works

- **Anonymous identity:** on the first like, post, comment or report, the server sets an httpOnly cookie holding a random UUID. Only `sha256(uuid + IDENTITY_SECRET)` is stored. The nickname (e.g. "Anonymous Takin") is derived from that hash. Neither the UUID nor the hash is ever sent to the browser.
- **Writes:** all writes are Server Actions in `app/actions.ts`. Reads are in `lib/queries.ts` and always `select` explicit public fields.
- **Moderation:** any content reported 5 times is hidden automatically. The moderator reviews it on the admin page (below). Posts and comments have a hidden honeypot field; submissions that fill it are silently ignored. Posts are limited to 2 links, and an identical post within 1 hour is blocked.
- **Write protection:** every write (post, comment, like, report, view batch) is checked on the server:
  - **Real browsers only:** the user-agent filter (`lib/bots.ts`) blocks crawlers, scripts and headless browsers. In-app browsers (Telegram, Discord, Facebook, Messenger, Instagram, WhatsApp) and phone models with "bot" in their name are allowed.
  - **Cookie required:** the anonymous browser cookie is issued when a page loads (`proxy.ts`). Writes without it are ignored.
  - **Rate limits:** stored in Postgres. Per browser ID: 1 post/min, 1 comment per 20 s, 30 likes/min, 1 view batch per 10 s, 10 reports/hour, 30 searches/min, 5 edits/min, 10 deletes/min, 60 notification "mark read"s/min. Per IP, 10× those limits plus 100 posts per day. Mobile carriers share IPs, so the per-browser limits do most of the work and the per-IP limits only stop large-scale abuse. `/api/views` answers `429`. Server Actions can't set an HTTP status, so they return `status: 429` in their result and the page shows a "slow down" message.
  - **Input limits:** title 120, description 2000, comment 1000 characters; view batches of at most 50 post IDs.
- **Sharing:** the Share button opens the phone's native share sheet (`navigator.share`). Where that isn't available, it opens a small sheet with Copy link, Telegram, WhatsApp, Facebook, Messenger (an app link on phones; on desktop it copies the link) and X. A share counts once per browser per post (`PostShare`, `Post.shareCount`), when native sharing completes, a target is tapped, or the link is copied. Cancelled native shares don't count. Shares add a small factor (0.5 each) to the Trending score.
- **Visitor stats:** the home page shows "🟢 12 reading now · 👀 1.2K this month · 🌏 3.4K all time" on one line (under 400px wide: "12 reading · 1.2K this month · 3.4K total").
  - **Heartbeat:** every page sends a tiny heartbeat (`POST /api/presence`) on load, then about once a minute while the tab is visible; it pauses while the tab is hidden.
  - **Reading now:** browsers with a heartbeat in the last 2½ minutes.
  - **Visitors this month:** unique browsers in the current calendar month, in Bhutan time (UTC+6).
  - **All time:** every browser ever seen (`AllTimeVisitor`: hash and first-seen date). The heartbeat adds the browser with `INSERT … ON CONFLICT DO NOTHING`, in the same statement as the other two. This table is never pruned. Migration `20261201205432_all_time_visitors` backfilled it once from the visit tables (`MonthlyVisitor`, `Presence`, `PostView`), using each browser's earliest date anywhere in the database. Write tables alone don't count, because seed data writes under made-up identities.
  - **Rules:** bots and requests without the anonymous cookie don't count. Only the anonymous identity hash is stored (no IPs), and only counts are ever returned.
  - **Cost:** all three numbers come from one query, cached for 30 seconds per server instance. Old `Presence` and `MonthlyVisitor` rows are pruned automatically; `AllTimeVisitor` is not.
- **Link previews:** each post has its own title, description and a 1200×630 image (`app/post/[id]/opengraph-image.tsx`). Hidden or missing posts get a generic AraTalk card.
- **Pagination:** the feed loads 20 posts at a time (infinite scroll plus a "Load more" button). Comments load 20 top-level comments at a time, newest first, with "Load more comments". Each thread shows its first 3 replies and loads 20 more per "View more replies" (`/api/posts/[id]/comments`, `/api/comments/[id]/replies`).
- **Database connections:** one shared Prisma client per server instance with a small pool (`connection_limit=5` by default, `DATABASE_POOL_SIZE` to change it).
- **Your own posts and comments:** whoever created a post or comment (the same anonymous identity hash) gets a "⋯" menu on it. Ownership is checked on the server; the page only receives a `mine` flag, never a hash.
  - **Delete:** any time, after a confirm step. Deleting a post removes its comments; deleting a comment removes its replies; comment counts are adjusted. After deleting a post you're taken back to the feed. The moderator's delete (admin page) uses the same code (`lib/content-delete.ts`).
  - **Edit:** title/description or comment text, within 10 minutes of posting, with the same validation, 2-link limit and duplicate-post rule as creating. Edited items show "edited". After 10 minutes the Edit option disappears, and the server refuses late edits too. Content hidden by reports can be deleted by its author but not edited.
- **Notifications:** the 🔔 in the header shows unread notifications (badge up to "9+"); `/notifications` lists them, newest first, 20 per page.
  - **What notifies you:** a comment on your post, a reply to your comment, and likes on your post or comment (grouped: "5 people liked your post"). Never your own actions; a crawler can't trigger any (writes refuse crawlers).
  - **Storage:** a `Notification` row per event (recipient and actor identity hashes stay on the server). Likes are one row per liker, so unliking takes yours back and nobody is counted twice. Rows are deleted with their post or comment, and when it's hidden (by reports or the moderator); rows older than 30 days are pruned now and then.
  - **No extra polling:** the unread count comes back in the existing `/api/presence` heartbeat (about once a minute while the tab is visible) and is rendered on full page loads. Opening an item marks it read; "Mark all as read" clears the rest.
- **Look:** warm off-white pages, navy text, blue buttons and links, and an orange hand-drawn underline (`components/Scribble.tsx`). Headings and post titles use the Newsreader serif; body text uses Inter. Primary buttons sit on a hard navy offset shadow (`btn-stack` in `app/globals.css`), and cards have a second "sheet of paper" behind them. Colours are role tokens in `app/globals.css` (`paper`, `card`, `navy`, `ink`, `ink-soft`, `primary`, `highlight`, `line` and more), with a dark navy set for dark mode. Every text pair meets WCAG AA; the orange is decorative and never used for text.
- **Dark mode:** new visitors start in Light, whatever their device setting; the footer has a Light / Dark / System switch, remembered in `localStorage` on this device (System then follows the device). A tiny inline script in `<head>` (`lib/theme.ts`) sets the theme before the first paint, so there's no flash. Colours are CSS variables in `app/globals.css` with a dark set under `[data-theme="dark"]`; every text pair meets WCAG AA (4.5:1) in both themes.
- **Saved posts:** the bookmark on post cards and the post page saves a post on this device only (`localStorage`, no server writes). `/saved` (linked in the footer) loads them in one request (`GET /api/posts/by-ids`) when it opens; posts deleted or hidden since are dropped from the list.
- **Logo and icons:** every icon is built from `public/brand/logo.png`, using the emblem without the wordmark (unreadable at icon sizes): the tab icon `app/icon.png`, the iPhone icon `app/apple-icon.png` (180×180, opaque), the install icons in `public/icons/` (192/512, plus maskable versions that keep the emblem inside Android's safe zone) and the emblem tile on link-preview images (`public/brand/emblem-256.png`). If the logo changes, regenerate them with sharp at the same sizes, give the files in `public/icons/` new names (installed apps then pick up the new icons) and bump `ASSETS_REV` in `app/sw.js/route.ts`.
- **Install on phone (PWA):** `app/manifest.ts` (name, colours, 192/512 and maskable icons in `public/icons/`, standalone), iPhone home-screen tags and the apple-touch-icon, and a small "Install AraTalk" card when an Android browser offers installing (once dismissed, never shown again on that device).
  - **Service worker** (`/sw.js`, from `app/sw.js/route.ts`, production only): caches the offline page and static, content-hashed files only. Pages always come from the network (they hold per-browser data); API routes, Server Actions, admin and notifications are never cached. Offline, pages show `/offline`.
  - **Updates:** `/sw.js` is served with `Cache-Control: no-cache` and carries Vercel's deployment id, so after a deploy the next visit installs the new worker and deletes the old caches.
- **Search:** the header has a search box (on phones, a search icon that opens a full-width bar); results are at `/search?q=…`, so they can be shared.
  - **What's searched:** post titles and text, never comments or hidden posts. Queries are 2–100 characters.
  - **How it matches:** Postgres full-text search with the `simple` configuration (no stemming or stop words, so romanised Bhutanese words and Dzongkha match as written; every word matches as a prefix), plus `pg_trgm` for partial words (`ILIKE`) and typos (word similarity). Ranked by relevance (title matches first), then newest.
  - **Indexes:** a GIN index on `post_search_vector(title, body)` and trigram GIN indexes on `title` and `body` (migration `20261129163146_post_search`, which also enables `pg_trgm`). The full-text index can't be written in `schema.prisma`, so it lives only in that migration; the trigram indexes are declared in the schema so Prisma doesn't drop them.
  - **Results:** the normal post cards, 20 per page with infinite scroll, matched words highlighted (rendered as text, never as HTML) and the excerpt moved to the first match.
  - **Limits and privacy:** 30 searches/min per browser. Crawlers can view results but aren't counted. Search terms are never stored or logged, and result pages are `noindex`.
- **Feed tabs:** Latest, Trending and Top. Top has This week / This month / All time. The tab and range are kept in the URL (`/?tab=top&range=week`).
  - **Trending:** `(1 + likes + 2 × comments + 0.1 × views) / (ageHours + 2)^1.5` over the last 30 days.
  - **Top:** ranked by `likes + comments`.
- **Infinite scroll:** pages of 20 come from `GET /api/feed`. Latest uses a `(createdAt, id)` cursor. Trending and Top freeze a ranked snapshot of post IDs on the first page, so likes arriving mid-scroll can't cause duplicates or skips. `GET /api/feed/new` is a cheap count used by the "new posts" pill, checked every 60 s.
- **Views:** a post's view counts once per browser, ever. It's stored as a `PostView` row with a unique `(postId, userHash)`, and `Post.viewCount` goes up only when a new row is created. A view counts when a feed card is at least 50% on screen for 2 seconds, or when the post page is opened. The browser batches viewed ids and sends them to `POST /api/views` every ~10 s, or with `navigator.sendBeacon` when the page is hidden. It remembers sent ids in `localStorage` so they aren't sent again. Obvious bots are ignored by user-agent, and `PostView` rows older than 30 days are pruned.

> Ranked-feed snapshots expire after 30 minutes. A later "load more" then re-ranks, and the browser drops posts it already shows.
