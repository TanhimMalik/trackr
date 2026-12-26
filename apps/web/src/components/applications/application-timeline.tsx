import {
  ACTIVE_STATUSES,
  APPLICATION_STATUS_LABELS,
  dueFrom,
  INTERVIEW_TYPE_LABELS,
  type ApplicationStatus,
} from "@trackr/domain";
import { DateText, DateTimeText } from "@/components/date-text";
import { DueDate } from "@/components/due-text";
import {
  describeEvent,
  eventActionFor,
  type EmailPreview,
  type TimelineEntry,
  type TimelineEvent,
} from "@/lib/applications/timeline";
import { gmailMessageUrl } from "@/lib/gmail";
import { daysSince, quietFor, timeUntil } from "@/lib/overview";
import { cn } from "@/lib/utils";
import type { Interview } from "@/server/db/types";
import { STATUS_LINE_DOWN } from "./status-line";
import { TimelineEventAction } from "./timeline-event-action";

const DAY_MS = 24 * 60 * 60 * 1000;

export type TimelineItem = TimelineEvent & { id: string; eventTimestamp: Date };

const META = "font-condensed text-xs font-medium text-muted-foreground";

/** One stop on the line, and the stretch of line below it. */
function Stop({
  mark,
  line,
  children,
}: {
  mark: React.ReactNode;
  /** Classes for the line down to the next stop; none for the last one. */
  line?: string;
  children: React.ReactNode;
}) {
  return (
    <li className="group/event grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3">
      <span aria-hidden="true" className="relative">
        {line && (
          <span
            className={cn(
              "absolute top-2.5 -bottom-2.5 left-1/2 -translate-x-1/2",
              line,
            )}
          />
        )}
        <span className="absolute top-2.5 left-1/2 flex -translate-1/2">
          {mark}
        </span>
      </span>
      <div className={cn("min-w-0", line && "pb-4")}>{children}</div>
    </li>
  );
}

function eventMark(event: TimelineEvent, { source }: TimelineEntry): string {
  const dot = "rounded-full border-2 border-card";
  if (event.revertedAt) return "size-[7px] rounded-full bg-border";
  if (event.statusAfter !== event.statusBefore) {
    if (event.statusAfter === "OFFER") {
      return cn(dot, "size-[17px] bg-status-offer");
    }
    if (event.statusAfter === "REJECTED" || event.statusAfter === "WITHDRAWN") {
      return "h-[3px] w-[15px] bg-status-neutral";
    }
  }
  return source.automatic
    ? cn(dot, "size-[13px] bg-foreground")
    : cn(
        dot,
        "size-[13px] bg-card shadow-[inset_0_0_0_2px_var(--status-interview)]",
      );
}

/** Where an entry came from, and what it changed, in one sentence. */
function sourceText(
  event: TimelineEvent,
  { source, transition }: TimelineEntry,
) {
  const parts = [source.automatic ? source.label : "Added by you"];
  if (source.confidence !== null) parts.push(`${source.confidence}% sure`);
  if (source.aiClassified) parts.push("read by Claude");
  // These two already name the stage in their title.
  const obvious =
    event.eventType === "STATUS_OVERRIDDEN" ||
    event.eventType === "APPLICATION_SUBMITTED";
  return (
    parts.join(", ") +
    (transition && !obvious
      ? `. Moved to ${APPLICATION_STATUS_LABELS[transition.to]}`
      : "")
  );
}

/** What an email said: who sent it, its subject and the sentence that mattered. */
function EmailExcerpt({ email }: { email: EmailPreview }) {
  // The evidence can be the subject itself; then the snippet says more.
  const quote =
    email.evidence &&
    email.evidence.toLowerCase() !== email.subject?.toLowerCase()
      ? email.evidence
      : email.snippet;
  return (
    <>
      <p className={cn(META, "truncate")}>
        {email.senderName ?? email.senderEmail ?? "Email"}
        {email.subject && `: ${email.subject}`}
      </p>
      {quote && <p className="mt-0.5 line-clamp-3">“{quote}”</p>}
    </>
  );
}

/** One event: what happened, the email's words, and where it came from. */
export function EventRecord({
  event,
  activeEvents,
}: {
  event: TimelineItem;
  activeEvents: number;
}) {
  const entry = describeEvent(event);
  const action = eventActionFor(event, activeEvents);
  const due = dueFrom(event.metadata);
  const url = event.email && gmailMessageUrl(event.email.gmailMessageId);

  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <p
          className={cn(
            "font-semibold",
            entry.reverted && "text-muted-foreground line-through",
          )}
        >
          {entry.title}
          {entry.detail && (
            <span className="font-condensed font-medium text-muted-foreground">
              {" "}
              {entry.detail}
            </span>
          )}
          {due && (
            <span className="font-condensed font-medium text-muted-foreground">
              {" "}
              Due <DueDate due={due} />
              {event.metadata.dueEdited === true && ", set by you"}
            </span>
          )}
        </p>
        <DateText
          date={event.eventTimestamp}
          className={cn(META, "whitespace-nowrap")}
        />
      </div>
      {event.email && !entry.reverted && <EmailExcerpt email={event.email} />}
      <div className="flex min-h-6 items-center gap-x-3">
        <p className={META}>
          {entry.reverted ? "Undone" : sourceText(event, entry)}
        </p>
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-condensed text-xs font-medium link"
          >
            Open in Gmail
          </a>
        )}
        {action && (
          <div
            className={cn(
              "-mr-2 ml-auto",
              // With a mouse, Undo appears on hover or focus; on touch
              // screens it stays visible. Restore always shows.
              action === "undo" &&
                "pointer-fine:opacity-0 pointer-fine:group-focus-within/event:opacity-100 pointer-fine:group-hover/event:opacity-100",
            )}
          >
            <TimelineEventAction
              eventId={event.id}
              action={action}
              label={entry.title}
            />
          </div>
        )}
      </div>
    </>
  );
}

/**
 * An application's history as its line running down the page, thicker with
 * each stage, to today and any interview still to come. Automatic entries say
 * where they came from and how sure Callback was.
 */
export function ApplicationTimeline({
  events,
  status,
  followUpSince,
  upcoming,
  now,
}: {
  /** In the order they happened. */
  events: TimelineItem[];
  status: ApplicationStatus;
  /** Quiet since then, and due a follow-up. */
  followUpSince: Date | null;
  /** Interviews still to come, soonest first. */
  upcoming: (Interview & { scheduledAt: Date })[];
  now: Date;
}) {
  const activeEvents = events.filter((event) => !event.revertedAt).length;
  const active = ACTIVE_STATUSES.includes(status);
  const showsToday = active || upcoming.length > 0;
  const lastNews = events.findLast((event) => !event.revertedAt);

  /** The stage the application was at after each event; undone ones don't count. */
  const stageAfter = (index: number) =>
    events.slice(0, index + 1).findLast((event) => event.statusAfter)
      ?.statusAfter;

  return (
    <ol>
      {events.map((event, index) => {
        const next = events[index + 1]?.eventTimestamp;
        const stage = stageAfter(index);
        const wait = next && next.getTime() - event.eventTimestamp.getTime();
        return (
          <Stop
            key={event.id}
            mark={<span className={eventMark(event, describeEvent(event))} />}
            line={
              next || showsToday
                ? ((stage && STATUS_LINE_DOWN[stage]) ?? "w-px bg-border")
                : undefined
            }
          >
            <EventRecord event={event} activeEvents={activeEvents} />
            {next && wait! >= 2 * DAY_MS && (
              <p className="mt-2 font-condensed text-xs font-semibold text-muted-foreground">
                {daysSince(event.eventTimestamp, next)}
              </p>
            )}
          </Stop>
        );
      })}
      {showsToday && (
        <Stop
          mark={<span className="h-0.5 w-5 bg-now" />}
          line={upcoming.length > 0 ? "w-0.5 bg-now" : undefined}
        >
          <p>
            <span className="font-semibold text-now">Today</span>{" "}
            {active && upcoming.length === 0 && lastNews && (
              <span
                className={cn(
                  "font-condensed font-medium",
                  followUpSince ? "text-now" : "text-muted-foreground",
                )}
              >
                {quietFor(followUpSince ?? lastNews.eventTimestamp, now)}
              </span>
            )}
          </p>
        </Stop>
      )}
      {upcoming.map((interview, index) => (
        <Stop
          key={interview.id}
          mark={
            <span className="size-[13px] rotate-45 border-2 border-card bg-now" />
          }
          line={index < upcoming.length - 1 ? "w-0.5 bg-now" : undefined}
        >
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-semibold text-now">
              {INTERVIEW_TYPE_LABELS[interview.interviewType]}
            </p>
            <span className="font-condensed text-xs font-semibold whitespace-nowrap text-now">
              {timeUntil(interview.scheduledAt, now)}
            </span>
          </div>
          <p className="text-muted-foreground">
            <DateTimeText date={interview.scheduledAt} withZone />
          </p>
        </Stop>
      ))}
    </ol>
  );
}
