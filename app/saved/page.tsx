import type { Metadata } from "next";
import { PageHeading } from "@/components/PageHeading";
import { SavedList } from "@/components/SavedList";

export const metadata: Metadata = {
  title: "Saved posts",
  robots: { index: false, follow: false },
};

export default function SavedPage() {
  return (
    <>
      <PageHeading eyebrow="Kept for later" title="Saved posts">
        <p className="text-sm">Saved on this device only.</p>
      </PageHeading>
      <SavedList />
    </>
  );
}
