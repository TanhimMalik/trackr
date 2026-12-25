import { Skeleton } from "@/components/ui/skeleton";

/**
 * Shown while a page loads after a navigation: its real title right away,
 * then the shape of what's coming, so the click feels answered.
 */
export function PageSkeleton({
  title,
  layout,
}: {
  title: string;
  layout: "board" | "list" | "sections";
}) {
  return (
    <div
      className="flex flex-col gap-5"
      role="status"
      aria-busy="true"
      aria-label={`Loading ${title.toLowerCase()}`}
    >
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {layout === "sections" && <Skeleton className="h-4 w-64" />}
      </div>
      {layout === "board" && (
        <div className="flex flex-col gap-3">
          {/* The view switch and filters, which wrap on small screens. */}
          <Skeleton className="mb-2 h-8 w-64 sm:hidden" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-8 w-72 max-lg:w-full" />
            <Skeleton className="h-7 w-96 max-w-full lg:hidden" />
            <Skeleton className="h-7 w-28 lg:hidden" />
          </div>
          <div className="flex gap-3 overflow-hidden">
            {[0, 1, 2, 3].map((column) => (
              <div
                key={column}
                className="flex h-96 min-w-[13.5rem] flex-1 flex-col gap-2 rounded-md bg-column p-2"
              >
                <Skeleton className="mx-1.5 my-0.5 h-4 w-24 bg-background" />
                {[0, 1, 2].map((card) => (
                  <Skeleton key={card} className="h-20 bg-card" />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      {layout === "list" && (
        <>
          <Skeleton className="h-7 w-56" />
          <div className="flex flex-col gap-4 rounded-md bg-card p-4">
            {Array.from({ length: 12 }, (_, row) => (
              <Skeleton key={row} className="h-5" />
            ))}
          </div>
        </>
      )}
      {layout === "sections" && (
        <div className="divide-y rounded-md bg-card px-4 sm:px-6">
          {[0, 1, 2].map((section) => (
            <div
              key={section}
              className="grid gap-x-12 gap-y-4 py-6 lg:grid-cols-[18rem_minmax(0,52rem)]"
            >
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-28" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
