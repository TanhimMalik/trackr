import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn("size-6 shrink-0", className)}
    >
      <path d="M0 10.5h9v3H0z" className="fill-status-neutral" />
      <path d="M9 8h9v8H9z" className="fill-foreground" />
      <path d="M20.5 4H23v16h-2.5z" className="fill-now" />
    </svg>
  );
}

/**
 * Logo linking to the overview. With `collapsible`, the wordmark hides on the
 * medium-width icon rail and reappears with the full sidebar.
 */
export function Logo({
  collapsible = false,
  className,
}: {
  collapsible?: boolean;
  className?: string;
}) {
  return (
    <Link
      href="/overview"
      className={cn(
        "flex items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <LogoMark />
      <span
        className={cn(
          "text-base font-semibold tracking-tight",
          collapsible && "md:sr-only xl:not-sr-only",
        )}
      >
        Callback
      </span>
    </Link>
  );
}
