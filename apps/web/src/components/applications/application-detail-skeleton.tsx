import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder while an application's details load. */
export function ApplicationDetailSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading">
      <div className="flex items-start gap-3 pb-3">
        <Skeleton className="size-11" />
        <div className="flex-1 space-y-2 pt-0.5">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
      </div>
      <Skeleton className="mb-3.5 h-4 w-64" />
      <div className="flex gap-2 pb-3">
        <Skeleton className="h-8 w-28" />
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-14" />
      </div>
      <div className="border-t pt-4">
        <Skeleton className="h-5 w-20" />
        {[0, 1, 2, 3].map((event) => (
          <div key={event} className="mt-4 flex gap-3">
            <Skeleton className="size-5" />
            <div className="flex-1 space-y-2 pb-5">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-full max-w-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
