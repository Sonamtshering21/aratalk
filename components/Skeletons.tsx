function Bar({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-[3px] bg-espresso/[0.07] ${className}`} />;
}

export function PostCardSkeleton() {
  return (
    <div className="border-b border-rule pt-5 pb-4" aria-hidden="true">
      <Bar className="h-5 w-3/4" />
      <Bar className="mt-3 h-3.5 w-full" />
      <Bar className="mt-2 h-3.5 w-5/6" />
      <div className="mt-4 flex items-center gap-2">
        <Bar className="size-6" />
        <Bar className="h-3 w-32" />
      </div>
    </div>
  );
}

export function FeedSkeleton() {
  return (
    <div role="status" aria-label="Loading posts">
      <PostCardSkeleton />
      <PostCardSkeleton />
      <PostCardSkeleton />
    </div>
  );
}

export function PostPageSkeleton() {
  return (
    <div role="status" aria-label="Loading post">
      <div className="flex items-center gap-3">
        <Bar className="size-9" />
        <Bar className="h-4 w-36" />
      </div>
      <Bar className="mt-5 h-8 w-4/5" />
      <Bar className="mt-6 h-4 w-full" />
      <Bar className="mt-3 h-4 w-full" />
      <Bar className="mt-3 h-4 w-2/3" />
      <div className="mt-8 h-24 animate-pulse rounded-[5px] border border-rule" />
    </div>
  );
}
