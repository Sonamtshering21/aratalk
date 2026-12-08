import type { Metadata } from "next";
import { CreatePostForm } from "@/components/CreatePostForm";
import { BackLink, PageHeading } from "@/components/PageHeading";

export const metadata: Metadata = { title: "Create a post" };

export default function NewPostPage() {
  return (
    <>
      <BackLink />
      <PageHeading eyebrow="Your turn to talk" title="Start a conversation">
        <p>No names needed. Just a title and a few words. Be kind; we&apos;re all friends here.</p>
      </PageHeading>
      <CreatePostForm />
    </>
  );
}
