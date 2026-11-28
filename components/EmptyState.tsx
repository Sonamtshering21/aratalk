import type { ReactNode } from "react";

/** A quiet, left-aligned notice between two rules. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border-y border-rule py-8">
      <div className="weave-rule mb-5 w-16" aria-hidden="true" />
      <h2 className="font-serif text-xl font-semibold text-espresso">{title}</h2>
      {children && <div className="mt-1.5 max-w-prose text-ink-soft">{children}</div>}
    </div>
  );
}
