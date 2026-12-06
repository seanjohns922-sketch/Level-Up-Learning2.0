function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-[#E3E5E0] ${className}`} aria-hidden="true" />;
}

export default function PlatformAdminLoading() {
  return (
    <div role="status" aria-label="Loading platform administration">
      <Skeleton className="h-3 w-40" />
      <Skeleton className="mt-3 h-9 w-full max-w-md" />
      <div className="mt-7 h-28 animate-pulse rounded-2xl bg-[#121314]" aria-hidden="true" />
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
      <span className="sr-only">Loading platform data...</span>
    </div>
  );
}
