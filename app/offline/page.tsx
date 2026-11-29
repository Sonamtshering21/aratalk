import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";

export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false, follow: false },
};

/** Shown by the service worker when a page can't load without a connection. */
export default function OfflinePage() {
  return (
    <EmptyState emoji="📶" title="You're offline">
      <p>AraTalk needs a connection to load talks. Check your signal and try again.</p>
    </EmptyState>
  );
}
