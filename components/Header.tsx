import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import emblem from "@/public/icons/logo-192.png";
import { BellLink } from "./BellLink";
import { HeaderSearch } from "./HeaderSearch";
import { NotificationBell } from "./NotificationBell";
import { PlusIcon } from "./icons";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-espresso/10 bg-cream/90 backdrop-blur-md">
      <div className="relative mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
        <Link
          href="/"
          className="group flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl"
          aria-label="AraTalk home"
        >
          {/* The AraTalk emblem on the logo's own white, in both themes. */}
          <span
            className="size-10 shrink-0 overflow-hidden rounded-2xl bg-[#fdffff] shadow-sm ring-1 ring-[rgb(52_37_27/0.12)] transition-transform group-hover:-rotate-6"
            aria-hidden="true"
          >
            <Image src={emblem} alt="" width={40} height={40} priority className="size-full" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-lg font-extrabold tracking-tight text-espresso">
              Ara<span className="text-gold-deep">Talk</span>
            </span>
            <span className="block truncate text-xs font-semibold text-ink-soft">
              No names. No shame. Just talk!
            </span>
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-1 md:gap-3">
          <HeaderSearch />
          {/* The unread count is read at request time, so it streams in. */}
          <Suspense fallback={<BellLink initial={0} />}>
            <NotificationBell />
          </Suspense>
          <Link
            href="/new"
            aria-label="Create Post"
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-accent px-3 text-sm font-bold text-on-accent shadow-sm transition hover:bg-accent-hover active:scale-95 min-[360px]:px-4"
          >
            <PlusIcon size={18} />
            {/* Icon only on the narrowest phones, to leave room for the bell. */}
            <span className="max-[359px]:sr-only">Create Post</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
