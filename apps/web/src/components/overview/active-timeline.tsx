import { ACTIVE_STATUSES, trackWindow } from "@trackr/domain";
import Link from "next/link";
import { AddApplicationButton } from "@/components/applications/application-dialogs";
import { TrackKey } from "@/components/applications/application-track";
import { agendaDates } from "@/components/applications/list-items";
import {
  TIMELINE_ROW,
  TimelineCells,
  TimelineHead,
} from "@/components/applications/timeline-row";
import { cn } from "@/lib/utils";
import type { Agenda } from "@/server/services/agenda";
import type { TrackedApplication } from "@/server/services/applications";

/** Applications in play as lines through time. */
export function ActiveTimeline({
  applications,
  total,
  agenda,
  now,
}: {
  applications: TrackedApplication[];
  total: number;
  agenda: Agenda;
  now: Date;
}) {
  const window = trackWindow(
    now,
    applications.map(({ track }) => track),
  );
  const datesFor = agendaDates(agenda);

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
          <TimelineHead now={now} window={window} />
          <ul>
            {applications.map((application) => (
              <li key={application.id} className="border-t">
                <Link
                  href={`/applications/${application.id}`}
                  className={cn(
                    TIMELINE_ROW,
                    "h-9 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset max-md:h-auto max-md:py-2",
                  )}
                >
                  <TimelineCells
                    application={application}
                    dates={datesFor(application.id)}
                    now={now}
                    window={window}
                  />
                </Link>
              </li>
            ))}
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
