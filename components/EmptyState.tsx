import type { ReactNode } from "react";

export function EmptyState({
  emoji,
  title,
  children,
}: {
  emoji: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-navy/25 bg-card/60 px-6 py-12 text-center">
      {/* The emoji in a small circle, like the numbered steps elsewhere. */}
      <div
        className="mx-auto grid size-16 place-items-center rounded-full border border-line bg-card text-3xl shadow-[4px_4px_0_0_var(--color-line)]"
        aria-hidden="true"
      >
        {emoji}
      </div>
      <h2 className="mt-4 font-serif text-2xl font-medium text-navy">{title}</h2>
      {children && <div className="mx-auto mt-1.5 max-w-sm text-ink-soft">{children}</div>}
    </div>
  );
}
