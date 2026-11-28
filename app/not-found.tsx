import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

export default function NotFound() {
  return (
    <EmptyState title="This talk has wandered off">
      <p>It may have been removed, hidden after reports, or it never existed.</p>
      <Link
        href="/"
        className="mt-5 inline-flex min-h-11 items-center rounded-[5px] bg-espresso px-4 text-sm font-semibold text-cream transition-colors hover:bg-espresso-soft active:bg-ink"
      >
        Back to all talks
      </Link>
    </EmptyState>
  );
}
