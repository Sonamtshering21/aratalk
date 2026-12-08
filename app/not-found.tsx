import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { ArrowRightIcon } from "@/components/icons";

export default function NotFound() {
  return (
    <EmptyState emoji="🍂" title="This conversation has wandered off">
      <p>It may have been removed, hidden after reports, or never existed.</p>
      <Link
        href="/"
        className="btn-stack mt-6 inline-flex min-h-12 items-center gap-2 rounded-lg bg-primary px-6 font-semibold text-on-primary hover:bg-primary-hover"
      >
        Back to the feed <ArrowRightIcon size={18} />
      </Link>
    </EmptyState>
  );
}
