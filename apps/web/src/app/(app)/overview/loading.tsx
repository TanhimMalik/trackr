import { Skeleton } from "@/components/ui/skeleton";

const PANELS = [
  { name: "needs-you", rows: 3, row: "h-11" },
  { name: "timeline", rows: 12, row: "h-9 max-md:h-16" },
];

export default function Loading() {
  return (
    <div
      className="flex flex-col gap-5"
      role="status"
      aria-busy="true"
      aria-label="Loading overview"
    >
      <Skeleton className="h-8 w-64 bg-card" />
      {PANELS.map(({ name, rows, row }) => (
        <div key={name} className="rounded-md bg-card px-4 pt-10 pb-4">
          {Array.from({ length: rows }, (_, index) => (
            <div key={index} className={`flex items-center border-t ${row}`}>
              <Skeleton className="h-3.5 w-2/5" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
