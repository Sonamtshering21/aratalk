"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ScribbleLine } from "./Scribble";

type Item = { href: string; label: string; isActive: (path: string, tab: string | null) => boolean };

const ITEMS: Item[] = [
  { href: "/", label: "Home", isActive: (path, tab) => path === "/" && tab !== "trending" },
  { href: "/?tab=trending", label: "Trending", isActive: (path, tab) => path === "/" && tab === "trending" },
  { href: "/saved", label: "Saved", isActive: (path) => path === "/saved" },
];

/** Simple text links for wide screens; the current one gets the orange underline. */
export function HeaderNav() {
  return (
    <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
      {/* The query string is only known in the browser: no underline until then. */}
      <Suspense fallback={<Links path={null} tab={null} />}>
        <LiveLinks />
      </Suspense>
    </nav>
  );
}

function LiveLinks() {
  return <Links path={usePathname()} tab={useSearchParams().get("tab")} />;
}

function Links({ path, tab }: { path: string | null; tab: string | null }) {
  return ITEMS.map((item) => {
    const active = path !== null && item.isActive(path, tab);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`relative inline-flex min-h-11 items-center rounded-lg px-3 text-[0.95rem] transition ${
          active ? "text-navy" : "text-ink-soft hover:text-navy"
        }`}
      >
        {item.label}
        {active && <ScribbleLine className="absolute right-3 bottom-1.5 left-3 h-1.5" />}
      </Link>
    );
  });
}
