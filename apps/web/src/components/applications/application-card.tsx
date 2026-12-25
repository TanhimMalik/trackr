import {
  APPLICATION_STATUS_LABELS,
  PLACEHOLDER_JOB_TITLE,
  type CardSignal,
} from "@trackr/domain";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { CompanyAvatar } from "./company-avatar";
import { FitBadge } from "./fit-badge";
import { LastNews } from "./last-news";
import type { ListItem } from "./list-items";

/** What the board needs to draw and act on one application. */
export type BoardItem = ListItem & { signal: CardSignal | null };

/** Who, which role, and one line of news. */
export function ApplicationCard({
  item,
  showStatus,
  now,
  actions,
  href,
  className,
}: {
  item: Omit<BoardItem, "defaults">;
  /** Name the stage, when the column holds more than one ("Final round"). */
  showStatus: boolean;
  now: Date;
  actions?: React.ReactNode;
  /** Makes the whole card open the application. */
  href?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "group/card relative rounded-md bg-card px-2.5 py-2 text-left",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <CompanyAvatar
          name={item.companyName}
          domain={item.companyDomain}
          className="size-5 rounded-sm"
        />
        <p className="min-w-0 flex-1 truncate font-semibold">
          {href ? (
            // Stretched over the card; native link dragging is off so the
            // board's own drag and drop keeps working.
            <Link
              href={href}
              draggable={false}
              className="outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
            >
              {item.companyName}
            </Link>
          ) : (
            item.companyName
          )}
        </p>
        {item.fitScore !== null && (
          <FitBadge
            score={item.fitScore}
            compact
            className={cn(
              "-my-0.5",
              // With a mouse, the menu takes its place on hover or focus.
              actions &&
                "pointer-fine:group-focus-within/card:opacity-0 pointer-fine:group-hover/card:opacity-0",
            )}
          />
        )}
        {actions && (
          <div className="relative z-10 -my-1 -mr-1.5 pointer-fine:absolute pointer-fine:top-1.5 pointer-fine:right-1.5 pointer-fine:m-0">
            {actions}
          </div>
        )}
      </div>
      <p
        className={cn(
          "mt-1 line-clamp-2 font-condensed leading-[1.15rem] font-medium break-words",
          // A role the email didn't name.
          item.jobTitle === PLACEHOLDER_JOB_TITLE &&
            "text-muted-foreground italic",
        )}
      >
        {item.jobTitle}
      </p>
      <p className="mt-1 flex justify-between gap-2 text-xs">
        <span className="truncate font-condensed font-medium text-muted-foreground">
          {showStatus
            ? APPLICATION_STATUS_LABELS[item.status]
            : item.signal?.label}
        </span>
        <LastNews news={item} now={now} />
      </p>
    </div>
  );
}
