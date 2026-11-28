import type { Metadata } from "next";
import Link from "next/link";
import { CreatePostForm } from "@/components/CreatePostForm";
import { ArrowLeftIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Start a talk" };

export default function NewPostPage() {
  return (
    <>
      <Link
        href="/"
        className="-ml-2 mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-[5px] px-2 text-sm text-ink-soft transition-colors hover:bg-espresso/[0.06] hover:text-espresso active:bg-espresso/10"
      >
        <ArrowLeftIcon size={16} /> All talks
      </Link>
      <h1 className="font-serif text-[1.875rem] leading-tight font-semibold tracking-[-0.01em] text-espresso">
        Start a talk
      </h1>
      <p className="mt-1 mb-6 max-w-[34rem] text-ink-soft">
        No names needed, just a title and a few honest words. Be kind; we&apos;re all friends at
        this table.
      </p>
      <CreatePostForm />
    </>
  );
}
