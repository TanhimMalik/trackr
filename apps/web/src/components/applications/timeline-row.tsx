import type { TrackWindow } from "@trackr/domain";
import { cn } from "@/lib/utils";
import type { TrackedApplication } from "@/server/services/applications";
import { ApplicationTrack, TrackAxis } from "./application-track";
import { CompanyAvatar } from "./company-avatar";
import { LastNews, type News } from "./last-news";
import { StatusBadge } from "./status-badge";

/** Phones put the line under the name; wider screens put it all on one row. */
export const TIMELINE_ROW =
  "grid grid-cols-[20px_minmax(0,1fr)_8.25rem] items-center gap-x-3 px-4 md:grid-cols-[20px_10rem_minmax(0,1fr)_8.25rem_6rem] lg:grid-cols-[20px_16rem_minmax(0,1fr)_8.25rem_6.5rem] lg:gap-x-3.5";

export function TimelineHead({
  now,
  window,
}: {
  now: Date;
  window: TrackWindow;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        TIMELINE_ROW,
        "h-8 font-condensed text-xs font-medium text-muted-foreground",
      )}
    >
      <span className="col-span-2 max-md:hidden">Company</span>
      <TrackAxis now={now} window={window} className="max-md:col-span-2" />
      <span>Stage</span>
      <span className="text-right max-md:hidden">Last news</span>
    </div>
  );
}

export type TimelineApplication = Pick<
  TrackedApplication,
  | "companyName"
  | "companyDomain"
  | "jobTitle"
  | "currentStatus"
  | "lastActivityAt"
  | "track"
>;

/**
 * What fills a `TIMELINE_ROW`. The stage and the last news are also in words,
 * since the line itself is only drawn.
 */
export function TimelineCells({
  application,
  dates,
  now,
  window,
}: {
  application: TimelineApplication;
  dates: Pick<News, "nextInterviewAt" | "followUpSince">;
  now: Date;
  window: TrackWindow;
}) {
  return (
    <>
      <CompanyAvatar
        name={application.companyName}
        domain={application.companyDomain}
        className="size-5 rounded-sm"
      />
      <span className="truncate">
        <span className="font-semibold">{application.companyName}</span>{" "}
        <span className="font-condensed font-medium text-muted-foreground">
          {application.jobTitle}
        </span>
      </span>
      <ApplicationTrack
        track={application.track}
        next={dates.nextInterviewAt}
        now={now}
        window={window}
        className="max-md:col-span-2 max-md:row-start-2 max-md:mt-1 max-md:h-5"
      />
      <StatusBadge status={application.currentStatus} />
      <LastNews
        news={{
          status: application.currentStatus,
          lastActivityAt: application.lastActivityAt,
          ...dates,
        }}
        now={now}
        className="max-md:mt-1 max-md:pl-5.5 md:text-right"
      />
    </>
  );
}
