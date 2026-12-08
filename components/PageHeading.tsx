import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftIcon } from "./icons";

/** Page title: a small italic serif eyebrow, a big serif heading, an optional intro. */
export function PageHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6">
      <p className="font-serif text-primary italic">{eyebrow}</p>
      <h1 className="mt-1 font-serif text-[2.1rem] leading-tight font-medium tracking-tight text-navy sm:text-4xl">
        {title}
      </h1>
      {children && <div className="mt-2 text-ink-soft">{children}</div>}
    </div>
  );
}

/** "← Back to the feed" above a page. */
export function BackLink({ href = "/", children = "Back to the feed" }: { href?: string; children?: ReactNode }) {
  return (
    <Link
      href={href}
      className="-ml-3 mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-ink-soft transition hover:bg-paper-deep hover:text-navy"
    >
      <ArrowLeftIcon size={18} /> {children}
    </Link>
  );
}
