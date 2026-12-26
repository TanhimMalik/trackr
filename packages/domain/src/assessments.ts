import { z } from "zod";
import type { ApplicationEventType, ApplicationStatus } from "./enums";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** A missed deadline stays in view this long. */
export const OVERDUE_DAYS = 7;
/** An assessment with no known deadline is worth asking about this long. */
export const UNDATED_DAYS = 14;

/** When an assessment is due, as precisely as it is known. */
export const dueSchema = z.discriminatedUnion("kind", [
  /** A stated moment, with its time zone. */
  z.object({ kind: z.literal("time"), at: z.iso.datetime({ offset: true }) }),
  /** A stated day, wherever the person is. */
  z.object({ kind: z.literal("day"), on: z.iso.date() }),
  /** Counted from when the email arrived ("within 5 days"). */
  z.object({
    kind: z.literal("counted"),
    at: z.iso.datetime({ offset: true }),
  }),
]);
export type Due = z.infer<typeof dueSchema>;

/** The due date an event's metadata holds, if any. */
export const dueFrom = (metadata: Record<string, unknown>): Due | null =>
  dueSchema.safeParse(metadata.due).data ?? null;

/** The last moment it can still be in time: a day ends last at UTC-12. */
export const dueMoment = (due: Due): Date =>
  due.kind === "day"
    ? new Date(Date.parse(due.on) + 36 * HOUR_MS)
    : new Date(due.at);

/** The part of an event that says where an assessment stands. */
export type AssessmentEvent = {
  id: string;
  type: ApplicationEventType;
  occurredAt: Date;
  due?: Due | null;
  /** The person set or cleared the date themselves. */
  dueEdited?: boolean;
  /** For a stage changed by hand. */
  toStatus?: ApplicationStatus;
};

export type OpenAssessment = {
  /** The event to change when the person corrects the date. */
  eventId: string;
  receivedAt: Date;
  due: Due | null;
};

const MOVED_ON: ReadonlySet<ApplicationEventType> = new Set([
  "ASSESSMENT_COMPLETED",
  "INTERVIEW_REQUESTED",
  "INTERVIEW_SCHEDULED",
  "INTERVIEW_RESCHEDULED",
  "NEXT_ROUND",
  "OFFER_RECEIVED",
  "REJECTION_RECEIVED",
  "APPLICATION_WITHDRAWN",
]);

const closes = ({ type, toStatus }: AssessmentEvent) =>
  type === "STATUS_OVERRIDDEN" ? toStatus !== "ASSESSMENT" : MOVED_ON.has(type);

/**
 * The assessment an application is waiting on, from its active events in the
 * order they happened, or null. Several emails can be about one assessment:
 * a date the person set wins, then the latest one an email states, and
 * "within 5 days" in a reminder never pushes the deadline back.
 */
export function openAssessment(
  events: readonly AssessmentEvent[],
): OpenAssessment | null {
  let open: OpenAssessment | null = null;
  let edited = false;
  let finishedOne = false;
  for (const event of events) {
    if (closes(event)) {
      finishedOne ||= open !== null;
      open = null;
      edited = false;
      continue;
    }
    if (event.type !== "ASSESSMENT_RECEIVED") continue;
    const due = event.due ?? null;
    // A date sent after the last one passed is a new deadline.
    if (
      open &&
      (!assessmentIsCurrent(open, event.occurredAt) ||
        (due && open.due && dueMoment(open.due) < event.occurredAt))
    ) {
      open = null;
      edited = false;
    }
    // Mail about the one just finished ("thanks for completing") has no date.
    if (!open && finishedOne && !due) continue;
    const first = open === null;
    open ??= { eventId: event.id, receivedAt: event.occurredAt, due };
    if (event.dueEdited) {
      open = { ...open, eventId: event.id, due };
      edited = true;
    } else if (!first && !edited && due) {
      const sooner =
        !open.due || dueMoment(due).getTime() < dueMoment(open.due).getTime();
      if (due.kind !== "counted" || sooner) {
        open = { ...open, eventId: event.id, due };
      }
    }
  }
  return open;
}

/** Whether an open assessment is still worth showing. */
export function assessmentIsCurrent(
  { due, receivedAt }: Pick<OpenAssessment, "due" | "receivedAt">,
  now: Date,
): boolean {
  const until = due
    ? dueMoment(due).getTime() + OVERDUE_DAYS * DAY_MS
    : receivedAt.getTime() + UNDATED_DAYS * DAY_MS;
  return until > now.getTime();
}
