"use client";

import { EmptyState } from "@/components/EmptyState";

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <EmptyState emoji="🫗" title="Oops, we spilled the Ara">
      <p>Something went wrong on our side. Give it another try in a moment.</p>
      <button
        type="button"
        onClick={() => retry()}
        className="btn-stack mt-6 inline-flex min-h-12 items-center gap-2 rounded-lg bg-primary px-6 font-semibold text-on-primary hover:bg-primary-hover"
      >
        Try again
      </button>
    </EmptyState>
  );
}
