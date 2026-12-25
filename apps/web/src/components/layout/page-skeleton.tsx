import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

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
      className={cn("flex flex-col", layout === "board" ? "gap-5" : "gap-6")}
      role="status"
      aria-busy="true"
      aria-label={`Loading ${title.toLowerCase()}`}
    >
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {layout !== "board" && <Skeleton className="h-4 w-64" />}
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
      {layout !== "board" &&
        [0, 1, 2].map((block) => (
          <Skeleton
            key={block}
            className={cn(
              "w-full rounded-xl",
              layout === "list" ? "h-16" : "h-36",
            )}
          />
        ))}
    </div>
  );
}
