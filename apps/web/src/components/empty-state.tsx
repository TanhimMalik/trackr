import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-md bg-card px-6 py-14 text-center",
        className,
      )}
    >
      <Icon className="size-5 text-muted-foreground" aria-hidden="true" />
      <div className="space-y-1">
        <h2 className="font-semibold">{title}</h2>
        <p className="mx-auto max-w-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}
