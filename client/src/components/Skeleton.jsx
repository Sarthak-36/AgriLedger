const SkeletonBlock = ({ className = "" }) => (
  <div className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`} />
);

export const CardSkeleton = ({ rows = 3 }) => (
  <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex items-start gap-3">
      <SkeletonBlock className="h-11 w-11 shrink-0" />
      <div className="flex-1 space-y-2">
        <SkeletonBlock className="h-4 w-1/3" />
        <SkeletonBlock className="h-3 w-1/4" />
      </div>
    </div>
    <div className="mt-4 space-y-2">
      {Array.from({ length: rows }).map((_, index) => (
        <SkeletonBlock key={index} className="h-10 w-full" />
      ))}
    </div>
  </div>
);

export const SkeletonList = ({ count = 3, rows = 3 }) => (
  <div className="space-y-4">
    {Array.from({ length: count }).map((_, index) => (
      <CardSkeleton key={index} rows={rows} />
    ))}
  </div>
);
