import type { Metadata } from "next";
import { SavedList } from "@/components/SavedList";

export const metadata: Metadata = {
  title: "Saved posts",
  robots: { index: false, follow: false },
};

export default function SavedPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight text-espresso">Saved posts</h1>
      <p className="mt-1 mb-5 text-sm text-ink-soft">Saved on this device only.</p>
      <SavedList />
    </>
  );
}
