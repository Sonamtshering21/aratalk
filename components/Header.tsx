import Link from "next/link";
import { PlusIcon } from "./icons";

export function Header() {
  return (
    <header className="sticky top-0 z-30 bg-espresso text-cream [--focus:var(--color-gold-light)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <Link
          href="/"
          className="flex min-h-11 min-w-0 items-center gap-2.5"
          aria-label="AraTalk home"
        >
          <span
            className="grid size-8 shrink-0 place-items-center rounded-[5px] border border-gold/50 text-base"
            aria-hidden="true"
          >
            🍶
          </span>
          <span className="min-w-0 leading-none">
            <span className="block font-serif text-[1.375rem] font-semibold tracking-[-0.01em]">
              Ara<span className="text-gold-light">Talk</span>
            </span>
            <span className="mt-1 block truncate text-xs text-cream/75">
              No names. No shame. Just talk!
            </span>
          </span>
        </Link>

        <Link
          href="/new"
          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-[5px] bg-gold px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-gold-light active:bg-gold-deep active:text-cream"
        >
          <PlusIcon size={16} />
          <span>Start a talk</span>
        </Link>
      </div>
      <div className="weave" aria-hidden="true" />
    </header>
  );
}
