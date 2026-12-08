import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import emblem from "@/public/icons/logo-192.png";
import { BellLink } from "./BellLink";
import { HeaderNav } from "./HeaderNav";
import { HeaderSearch } from "./HeaderSearch";
import { NotificationBell } from "./NotificationBell";
import { PlusIcon } from "./icons";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-4">
        {/* Logo tile: the emblem and name on white, with a thin navy outline. */}
        <Link
          href="/"
          className="flex min-h-11 min-w-0 items-center gap-1.5 rounded-xl border-[1.5px] border-navy/80 bg-white py-1 pr-2.5 pl-1 sm:gap-2.5 sm:pr-3.5"
          aria-label="AraTalk home"
        >
          <Image src={emblem} alt="" width={36} height={36} priority className="size-8 shrink-0 min-[360px]:size-9" />
          <span className="min-w-0 leading-none">
            <span className="block font-serif text-[1.3rem] font-semibold tracking-tight text-[#1b2a41]">
              AraTalk
            </span>
            {/* Hidden on the narrowest phones, to leave room for the buttons. */}
            <span className="mt-0.5 block truncate font-serif text-[0.8rem] text-[#5b6470] italic max-[359px]:hidden">
              No names. No shame.
            </span>
          </span>
        </Link>

        <HeaderNav />

        <div className="flex shrink-0 items-center gap-1 md:gap-3">
          <HeaderSearch />
          {/* The unread count is read at request time, so it streams in. */}
          <Suspense fallback={<BellLink initial={0} />}>
            <NotificationBell />
          </Suspense>
          <Link
            href="/new"
            aria-label="Create Post"
            className="btn-stack ml-1 flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-on-primary hover:bg-primary-hover min-[480px]:px-4"
          >
            <PlusIcon size={18} />
            {/* Icon only on phones, to leave room for the logo tile, search and bell. */}
            <span className="max-[479px]:sr-only">Create Post</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
