"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { PlusIcon } from "./icons";

/**
 * Narrow phones (under 480px), where the header's Create Post button is only a
 * "+": a round floating Create Post button at the bottom right. Hidden on the
 * create page itself. The footer leaves room for it, so it never sits over
 * the last post's buttons or the footer text.
 */
export function CreatePostFab() {
  // The path is URL data: read inside Suspense (the button itself is the fallback).
  return (
    <Suspense fallback={<FabLink />}>
      <FabUnlessCreating />
    </Suspense>
  );
}

function FabUnlessCreating() {
  return usePathname() === "/new" ? null : <FabLink />;
}

function FabLink() {
  return (
    <Link
      href="/new"
      aria-label="Create Post"
      className="btn-stack fixed right-4 bottom-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.75rem))] z-30 grid size-14 place-items-center rounded-full bg-primary text-on-primary hover:bg-primary-hover min-[480px]:hidden"
    >
      <PlusIcon size={26} />
    </Link>
  );
}
