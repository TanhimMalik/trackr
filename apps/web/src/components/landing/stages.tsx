import { INTERVIEW_TYPE_LABELS, type ApplicationStatus } from "@trackr/domain";
import { Mail } from "lucide-react";
import { EventRecord } from "@/components/applications/application-timeline";
import { EventDot } from "@/components/applications/application-track";
import { CompanyAvatar } from "@/components/applications/company-avatar";
import { FitBadge } from "@/components/applications/fit-badge";
import { StatusBadge } from "@/components/applications/status-badge";
import { STATUS_LINE_DOWN } from "@/components/applications/status-line";
import { DateText, DateTimeText } from "@/components/date-text";
import { StartDemoButton } from "@/components/landing/start-demo-button";
import { NeedsYouItem } from "@/components/overview/needs-you";
import { describeEvent } from "@/lib/applications/timeline";
import { quietFor, timeUntil } from "@/lib/overview";
import { cn } from "@/lib/utils";
import { DEMO_EMAILS } from "@/server/demo/emails";
import {
  sampleApplication,
  sampleFit,
  type SampleApplication,
} from "@/server/demo/sample";

/** Text on the left, the line down the middle, the product on the right. */
const STOP =
  "grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-4 lg:grid-cols-[minmax(0,22rem)_2.5rem_minmax(0,1fr)] lg:gap-x-6";

const DOT = "rounded-full border-2 border-background";

/** One stage: what Callback does there, and a piece of the demo that shows it. */
function Stop({
  stage,
  title,
  text,
  children,
}: {
  stage: ApplicationStatus;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <li className={STOP}>
      <span
        aria-hidden="true"
        className="relative row-span-2 lg:col-start-2 lg:row-span-1 lg:row-start-1"
      >
        <span
          className={cn(
            "absolute top-2.5 -bottom-2.5 left-1/2 -translate-x-1/2",
            STATUS_LINE_DOWN[stage] ?? "w-px bg-status-neutral",
          )}
        />
        <span
          className={cn(
            "absolute top-2.5 left-1/2 -translate-1/2",
            DOT,
            stage === "SAVED"
              ? "size-[15px] bg-background shadow-[inset_0_0_0_2px_var(--status-neutral)]"
              : stage === "OFFER"
                ? "size-[21px] bg-status-offer"
                : "size-[17px] bg-foreground",
          )}
        />
      </span>
      <div className="space-y-1.5 pb-5 lg:col-start-1 lg:row-start-1 lg:pb-14">
        <StatusBadge status={stage} className="text-muted-foreground" />
        <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
        <p className="max-w-prose text-base text-muted-foreground">{text}</p>
      </div>
      <div className="col-start-2 min-w-0 pb-12 lg:col-start-3 lg:row-start-1 lg:pb-14">
        <div className="rounded-md bg-card px-4 sm:px-5">{children}</div>
      </div>
    </li>
  );
}

function Company({
  application,
}: {
  application: Pick<
    SampleApplication,
    "companyName" | "companyDomain" | "jobTitle"
  >;
}) {
  return (
    <p className="flex items-center gap-3">
      <CompanyAvatar
        name={application.companyName}
        domain={application.companyDomain}
        className="size-5 rounded-sm"
      />
      <span className="min-w-0 truncate">
        <span className="font-semibold">{application.companyName}</span>{" "}
        <span className="font-condensed font-medium text-muted-foreground">
          {application.jobTitle}
        </span>
      </span>
    </p>
  );
}

/** Some of an application's events, as its own timeline words them. */
function Records({
  application,
  events,
}: {
  application: SampleApplication;
  events: SampleApplication["events"];
}) {
  return (
    <div className="space-y-3 py-4">
      <Company application={application} />
      <ul className="space-y-3 sm:pl-8">
        {events.map((event) => (
          <li key={event.id}>
            {/* As the only event that counts, it has no Undo to offer. */}
            <EventRecord event={event} activeEvents={1} />
          </li>
        ))}
      </ul>
    </div>
  );
}

const JOB_POSTS = [
  "Northwind Pay",
  "Contoso Cloud",
  "Wingtip Commerce",
  "Fabrikam Health",
];

function JobPosts() {
  return (
    <ul className="divide-y">
      {JOB_POSTS.map(sampleFit).map((post) => (
        <li key={post.companyName} className="flex items-start gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p>
              <span className="font-semibold">{post.companyName}</span>{" "}
              <span className="font-condensed font-medium text-muted-foreground">
                {post.jobTitle}
              </span>
            </p>
            <p>{post.summary}</p>
            {post.quote && (
              <p className="text-muted-foreground">“{post.quote}”</p>
            )}
          </div>
          <FitBadge score={post.score} />
        </li>
      ))}
    </ul>
  );
}

function Waiting({
  interview: { nextInterview, ...interview },
  quiet,
  now,
}: {
  interview: SampleApplication;
  quiet: SampleApplication;
  now: Date;
}) {
  const logo = ({ companyName, companyDomain }: typeof interview) => (
    <CompanyAvatar
      name={companyName}
      domain={companyDomain}
      className="size-5 rounded-sm"
    />
  );
  const email = DEMO_EMAILS.find(({ id }) => id === "recruiter")!;
  return (
    <ul className="py-2 [&>li:first-child]:border-t-0">
      {nextInterview && (
        <NeedsYouItem
          icon={logo(interview)}
          title={interview.companyName}
          urgent={timeUntil(nextInterview.scheduledAt, now)}
          detail={
            <>
              {INTERVIEW_TYPE_LABELS[nextInterview.interviewType]},{" "}
              <DateTimeText date={nextInterview.scheduledAt} withZone />
            </>
          }
        />
      )}
      {quiet.followUpSince && (
        <NeedsYouItem
          icon={logo(quiet)}
          title={quiet.companyName}
          urgent={quietFor(quiet.followUpSince, now)}
          detail="Time to follow up"
        />
      )}
      <NeedsYouItem
        icon={<Mail className="size-4" aria-hidden="true" />}
        title="Track this job?"
        detail={`${email.fromName} wrote about “${email.subject}”`}
      />
    </ul>
  );
}

function History({ application }: { application: SampleApplication }) {
  return (
    <div className="py-4">
      <Company application={application} />
      <ul className="mt-3 sm:pl-8">
        {application.events.toReversed().map((event) => {
          const { title, source } = describeEvent(event);
          return (
            <li
              key={event.id}
              className="flex min-h-9 items-center gap-3 border-t py-1.5"
            >
              <DateText
                date={event.eventTimestamp}
                className="w-12 shrink-0 font-condensed text-xs font-medium text-muted-foreground"
              />
              <EventDot automatic={source.automatic} />
              <p className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-medium">{title}</span>
                <span className="font-condensed text-xs font-medium text-muted-foreground">
                  {source.label}
                  {source.confidence !== null && `, ${source.confidence}% sure`}
                </span>
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A job search as one line down the page, thicker with each stage, to today. */
export function Stages({ now }: { now: Date }) {
  const figma = sampleApplication("Figma", now);
  const asana = sampleApplication("Asana", now);
  const discord = sampleApplication("Discord", now);

  return (
    <section aria-labelledby="stages">
      <h2 id="stages" className="text-2xl font-semibold tracking-tight">
        What it does at each stage
      </h2>
      <ol className="mt-8">
        <Stop
          stage="SAVED"
          title="See which jobs fit"
          text="Upload a resume and Callback scores a job out of 100, with the posting's own words behind the score. The browser extension can score every job tab in a window at once, so you save the good ones and close the rest."
        >
          <JobPosts />
        </Stop>
        <Stop
          stage="APPLIED"
          title="Apply as usual"
          text="Submit on Greenhouse, Lever or Ashby and the extension writes it down. Anywhere else, the confirmation email does."
        >
          <Records application={discord} events={discord.events} />
        </Stop>
        <Stop
          stage="ASSESSMENT"
          title="Let replies move it along"
          text="Callback reads job email from Gmail, read-only. Fixed rules decide what most of it means, and Claude reads only what they can't settle. The sentence that mattered is kept, never the whole email."
        >
          <div className="divide-y">
            <Records application={figma} events={figma.events.slice(-1)} />
            <Records application={asana} events={asana.events.slice(-1)} />
          </div>
        </Stop>
        <Stop
          stage="INTERVIEW"
          title="Know what needs you"
          text="Interviews coming up, follow-ups that are due, and email Callback isn't sure about. It asks instead of guessing, and nothing changes until you answer."
        >
          <Waiting
            interview={sampleApplication("Ramp", now)}
            quiet={sampleApplication("Notion", now)}
            now={now}
          />
        </Stop>
        <Stop
          stage="OFFER"
          title="Keep the whole story"
          text="What happened, when, where it came from and how sure Callback was. If it got one wrong, undo it and the stage is worked out again."
        >
          <History application={sampleApplication("Stripe", now)} />
        </Stop>
        <li className={STOP}>
          <span aria-hidden="true" className="relative lg:col-start-2">
            <span className="absolute top-2.5 left-1/2 h-1 w-5 -translate-1/2 bg-now lg:w-10" />
          </span>
          <div className="space-y-3 lg:col-start-3">
            <div className="space-y-1.5">
              <p className="font-condensed font-semibold text-now">Today</p>
              <h3 className="text-xl font-semibold tracking-tight">
                Try it on this job search
              </h3>
              <p className="max-w-prose text-base text-muted-foreground">
                The demo opens a private workspace with these applications in
                it. No sign-up.
              </p>
            </div>
            <StartDemoButton size="lg" className="items-start" />
          </div>
        </li>
      </ol>
    </section>
  );
}
