import { ACTIVE_STATUSES, trackWindow } from "@trackr/domain";
import Link from "next/link";
import { AddApplicationButton } from "@/components/applications/application-dialogs";
import {
  ApplicationTrack,
  TrackAxis,
  TrackKey,
} from "@/components/applications/application-track";
import { CompanyAvatar } from "@/components/applications/company-avatar";
import { StatusBadge } from "@/components/applications/status-badge";
import { quietFor, timeUntil } from "@/lib/overview";
import { cn } from "@/lib/utils";
import type { Agenda } from "@/server/services/agenda";
import type { ActiveApplication } from "@/server/services/applications";

/** Phones put the line under the name; wider screens put it all on one row. */
const TIMELINE_ROW =
  "grid grid-cols-[20px_minmax(0,1fr)_8.25rem] items-center gap-x-3 px-4 md:grid-cols-[20px_10rem_minmax(0,1fr)_8.25rem_6rem] lg:grid-cols-[20px_16rem_minmax(0,1fr)_8.25rem_6.5rem] lg:gap-x-3.5";

/**
 * Applications in play as lines through time. The stage and the last news are
 * also in words, since the lines themselves are only drawn.
 */
export function ActiveTimeline({
  applications,
  total,
  agenda,
  now,
}: {
  applications: ActiveApplication[];
  total: number;
  agenda: Agenda;
  now: Date;
}) {
  const window = trackWindow(
    now,
    applications.map(({ track }) => track),
  );
  // Soonest first, so the first one found is the next one.
  const nextInterview = (id: string) =>
    agenda.interviews.find(({ applicationId }) => applicationId === id)?.at;
  const quietSince = new Map(
    agenda.followUps.map((due) => [due.applicationId, due.quietSince]),
  );

  return (
    <section aria-labelledby="in-play" className="rounded-md bg-card">
      <h2 id="in-play" className="sr-only">
        Applications in play
      </h2>
      {applications.length === 0 ? (
        <p className="p-4 text-muted-foreground">
          Nothing in play right now. Applications you&apos;ve sent stay here
          until they close.
        </p>
      ) : (
        <>
          <div
            aria-hidden="true"
            className={cn(
              TIMELINE_ROW,
              "h-8 font-condensed text-xs font-medium text-muted-foreground",
            )}
          >
            <span className="col-span-2 max-md:hidden">Company</span>
            <TrackAxis
              now={now}
              window={window}
              className="max-md:col-span-2"
            />
            <span>Stage</span>
            <span className="text-right max-md:hidden">Last news</span>
          </div>
          <ul>
            {applications.map((application) => {
              const next = nextInterview(application.id);
              const due = quietSince.get(application.id);
              return (
                <li key={application.id} className="border-t">
                  <Link
                    href={`/applications/${application.id}`}
                    className={cn(
                      TIMELINE_ROW,
                      "h-9 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset max-md:h-auto max-md:py-2",
                    )}
                  >
                    <CompanyAvatar
                      name={application.companyName}
                      domain={application.companyDomain}
                      className="size-5 rounded-sm"
                    />
                    <span className="truncate">
                      <span className="font-semibold">
                        {application.companyName}
                      </span>{" "}
                      <span className="font-condensed font-medium text-muted-foreground">
                        {application.jobTitle}
                      </span>
                    </span>
                    <ApplicationTrack
                      track={application.track}
                      next={next}
                      now={now}
                      window={window}
                      className="max-md:col-span-2 max-md:row-start-2 max-md:mt-1 max-md:h-5"
                    />
                    <StatusBadge status={application.currentStatus} />
                    <span
                      className={cn(
                        "font-condensed font-medium whitespace-nowrap max-md:mt-1 max-md:pl-5.5 md:text-right",
                        next || due
                          ? "font-semibold text-now"
                          : "text-muted-foreground",
                      )}
                    >
                      {next
                        ? timeUntil(next, now)
                        : quietFor(due ?? application.lastActivityAt, now)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t px-4 py-2.5">
        {applications.length > 0 && <TrackKey className="mr-auto" />}
        {total > applications.length && (
          <Link
            href={`/applications?view=table&sort=status&status=${ACTIVE_STATUSES.join(",")}`}
            className="link"
          >
            Show all {total}
          </Link>
        )}
        <AddApplicationButton size="sm" variant="outline" />
      </div>
    </section>
  );
}
