"use client";

import { EmptyState } from "@/components/EmptyState";

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <EmptyState title="We spilled the Ara">
      <p>Something went wrong on our side. Give it a moment and try again.</p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-5 inline-flex min-h-11 items-center rounded-[5px] bg-espresso px-4 text-sm font-semibold text-cream transition-colors hover:bg-espresso-soft active:bg-ink"
      >
        Try again
      </button>
    </EmptyState>
  );
}
