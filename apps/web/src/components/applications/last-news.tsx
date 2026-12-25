import { ACTIVE_STATUSES, type ApplicationStatus } from "@trackr/domain";
import { DateText } from "@/components/date-text";
import { quietFor, timeUntil } from "@/lib/overview";
import { cn } from "@/lib/utils";

export type News = {
  status: ApplicationStatus;
  lastActivityAt: Date;
  /** The next scheduled interview still to come. */
  nextInterviewAt: Date | null;
  /** Quiet since then, and due a follow-up. */
  followUpSince: Date | null;
};

/**
 * How long an application has been quiet, or how soon its interview is. Red
 * when it needs the person; a plain date once it isn't in play.
 */
export function LastNews({
  news: { status, lastActivityAt, nextInterviewAt, followUpSince },
  now,
  className,
}: {
  news: News;
  now: Date;
  className?: string;
}) {
  const urgent = nextInterviewAt ?? followUpSince;
  return (
    <span
      className={cn(
        "font-condensed font-medium whitespace-nowrap",
        urgent ? "font-semibold text-now" : "text-muted-foreground",
        className,
      )}
    >
      {nextInterviewAt ? (
        timeUntil(nextInterviewAt, now)
      ) : ACTIVE_STATUSES.includes(status) ? (
        quietFor(followUpSince ?? lastActivityAt, now)
      ) : (
        <DateText date={lastActivityAt} relative />
      )}
    </span>
  );
}
