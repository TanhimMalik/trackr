import { trackWindow } from "@trackr/domain";
import { TrackKey } from "@/components/applications/application-track";
import {
  TIMELINE_ROW,
  TimelineCells,
  TimelineHead,
} from "@/components/applications/timeline-row";
import { cn } from "@/lib/utils";
import { sampleApplication } from "@/server/demo/sample";

const COMPANIES = [
  "Stripe",
  "Duolingo",
  "Ramp",
  "Asana",
  "Figma",
  "Notion",
  "Linear",
  "Discord",
];

/** Some of the demo's applications, drawn as they are on its Overview. */
export function SampleTimeline({ now }: { now: Date }) {
  const applications = COMPANIES.map((company) =>
    sampleApplication(company, now),
  );
  const window = trackWindow(
    now,
    applications.map(({ track }) => track),
  );

  return (
    <section aria-labelledby="sample" className="rounded-md bg-card">
      <h2 id="sample" className="sr-only">
        A sample job search
      </h2>
      <TimelineHead now={now} window={window} />
      <ul>
        {applications.map((application) => (
          <li
            key={application.companyName}
            className={cn(
              TIMELINE_ROW,
              "h-9 border-t max-md:h-auto max-md:py-2",
            )}
          >
            <TimelineCells
              application={application}
              dates={{
                nextInterviewAt: application.nextInterview?.scheduledAt ?? null,
                followUpSince: application.followUpSince,
              }}
              now={now}
              window={window}
            />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t px-4 py-2.5">
        <TrackKey />
        <p className="text-xs text-muted-foreground">
          Sample data. The companies are real, the applications aren&apos;t.
        </p>
      </div>
    </section>
  );
}
