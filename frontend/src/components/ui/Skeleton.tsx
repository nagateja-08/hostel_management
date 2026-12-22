export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-[#EBEEE9] ${className}`} />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <SkeletonBlock className="h-7 w-48" />
          <SkeletonBlock className="h-4 w-72" />
        </div>
        <SkeletonBlock className="h-9 w-32" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-lg border border-[#E7EAE6] bg-white p-4 space-y-2.5">
            <SkeletonBlock className="h-3.5 w-24" />
            <SkeletonBlock className="h-7 w-28" />
            <SkeletonBlock className="h-3 w-36" />
          </div>
        ))}
      </div>
      <div className="rounded-lg border border-[#E7EAE6] bg-white p-5 space-y-3">
        <SkeletonBlock className="h-5 w-44" />
        <SkeletonBlock className="h-48 w-full" />
      </div>
    </div>
  );
}
