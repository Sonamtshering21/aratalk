import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { isAdmin } from "@/lib/admin";
import { getAdminDashboard, type AdminItem } from "@/lib/admin-queries";
import { timeAgo } from "@/lib/time";
import { adminLogout } from "./actions";
import { ItemActions } from "./ItemActions";

export default function AdminPage() {
  return (
    <Suspense fallback={<p className="text-ink-soft" role="status">Loading…</p>}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  // proxy.ts already 404s without a session; this is the second check.
  if (!(await isAdmin())) notFound();
  const { reported, hidden, recent, readAt } = await getAdminDashboard();

  const sections = [
    { id: "reported", title: "Reported", note: "Visible posts and comments with at least one report. Most recently reported first.", items: reported },
    { id: "hidden", title: "Hidden", note: "Hidden automatically after 5 reports, or by you.", items: hidden },
    { id: "recent", title: "Recent", note: "The latest 50 posts and comments.", items: recent },
  ];

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-espresso">Moderation</h1>
        <form action={adminLogout}>
          <button
            type="submit"
            className="min-h-11 rounded-full px-4 text-sm font-bold text-ink-soft transition hover:bg-cream-deep hover:text-espresso"
          >
            Log out
          </button>
        </form>
      </div>

      <nav aria-label="Sections" className="mb-6 grid grid-cols-3 gap-1 rounded-full bg-cream-deep p-1">
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-full text-sm font-bold text-espresso transition hover:bg-card/60"
          >
            {s.title}
            <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${s.id === "reported" && s.items.length > 0 ? "bg-danger-strong text-on-danger" : "bg-card/70 text-ink-soft"}`}>
              {s.items.length}
            </span>
          </a>
        ))}
      </nav>

      <div className="space-y-10">
        {sections.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-24">
            <h2 className="text-lg font-extrabold text-espresso">
              {s.title} <span className="text-ink-soft">({s.items.length})</span>
            </h2>
            <p className="mb-3 text-sm text-ink-soft">{s.note}</p>
            {s.items.length === 0 ? (
              <p className="rounded-card border-2 border-dashed border-espresso/15 px-4 py-6 text-center text-ink-soft">
                Nothing here.
              </p>
            ) : (
              <ul className="space-y-3">
                {s.items.map((item) => (
                  <li key={`${item.kind}:${item.id}`}>
                    <ItemCard item={item} now={readAt} compact={s.id === "recent"} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

function Badge({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "warn" | "hidden" }) {
  const tones = {
    plain: "bg-cream-deep text-espresso",
    warn: "bg-danger-soft text-danger",
    hidden: "bg-espresso text-cream",
  };
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tones[tone]}`}>{children}</span>;
}

function ItemCard({ item, now, compact }: { item: AdminItem; now: number; compact: boolean }) {
  const kindLabel = item.kind === "POST" ? "Post" : item.isReply ? "Reply" : "Comment";
  return (
    <article className="min-w-0 rounded-card bg-card p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge>{kindLabel}</Badge>
        {item.hidden && <Badge tone="hidden">Hidden</Badge>}
        {item.reportCount > 0 && (
          <Badge tone="warn">
            {item.reportCount} {item.reportCount === 1 ? "report" : "reports"}
          </Badge>
        )}
      </div>

      <p className="mt-2 text-sm text-ink-soft">
        <span className="font-bold text-espresso">{item.nickname}</span> ·{" "}
        <time dateTime={item.createdAt}>{timeAgo(new Date(item.createdAt), now)}</time>
        {item.kind === "POST" && (
          <>
            {" "}
            · {item.likeCount} likes · {item.commentCount} comments
          </>
        )}
      </p>

      {item.title && <h3 className="mt-1.5 text-lg leading-snug font-extrabold wrap-anywhere text-ink">{item.title}</h3>}
      <p className={`mt-1 leading-relaxed wrap-anywhere whitespace-pre-wrap text-ink ${compact ? "line-clamp-4" : ""}`}>
        {item.body}
      </p>

      {item.kind === "COMMENT" && (
        <p className="mt-2 text-sm text-ink-soft">
          On{" "}
          <Link href={`/post/${item.postId}`} className="font-bold text-gold-deep underline underline-offset-2">
            {item.postTitle}
          </Link>
        </p>
      )}
      {item.kind === "POST" && !item.hidden && (
        <p className="mt-2 text-sm">
          <Link href={`/post/${item.postId}`} className="font-bold text-gold-deep underline underline-offset-2">
            Open post
          </Link>
        </p>
      )}

      {item.reports.length > 0 && !compact && (
        <div className="mt-3 rounded-2xl bg-cream p-3">
          <p className="text-xs font-bold tracking-wide text-ink-soft uppercase">Report reasons</p>
          <ul className="mt-1 space-y-1 text-sm">
            {item.reports.map((r, i) => (
              <li key={i} className="flex gap-2">
                <span className="min-w-0 flex-1 wrap-anywhere text-ink">
                  {r.reason ?? <span className="text-ink-soft italic">No reason given</span>}
                </span>
                <time dateTime={r.createdAt} className="shrink-0 text-ink-soft">
                  {timeAgo(new Date(r.createdAt), now)}
                </time>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ItemActions kind={item.kind} id={item.id} hidden={item.hidden} reportCount={item.reportCount} />
    </article>
  );
}
