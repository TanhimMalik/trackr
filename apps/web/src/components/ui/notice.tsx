import { CircleCheck, TriangleAlert } from "lucide-react";
import { cn } from "cn";

/** A message about something that just failed or worked, next to where it happened. */
export function Notice({
  tone = "error",
  className,
  children,
}: {
  tone?: "error" | "success";
  className?: string;
  children: React.ReactNode;
}) {
  const Icon = tone === "error" ? TriangleAlert : CircleCheck;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex gap-2 rounded-md px-3 py-2",
        tone === "error" ? "bg-now/10" : "bg-success/10",
        className,
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "error" ? "text-now" : "text-success",
        )}
      />
      <p className="min-w-0 flex-1">{children}</p>
    </div>
  );
}
