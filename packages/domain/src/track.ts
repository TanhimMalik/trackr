import type { ApplicationStatus } from "./enums";
import { deriveApplicationState, type StatusEvent } from "./status";

const DAY_MS = 24 * 60 * 60 * 1000;
const TRACK_DAYS_BEFORE = 48;
const TRACK_DAYS_AFTER = 12;

/** A stretch of time an application spent at one status. */
export type TrackSpan = { status: ApplicationStatus; start: Date; end: Date };

/** Something that happened, marked on the line. */
export type TrackMark = {
  at: Date;
  kind: "automatic" | "manual" | "offer" | "closed";
};

export type ApplicationTrack = { spans: TrackSpan[]; marks: TrackMark[] };

/** The dates a set of tracks is drawn between. */
export type TrackWindow = { start: Date; end: Date };

export function trackWindow(now: Date): TrackWindow {
  return {
    start: new Date(now.getTime() - TRACK_DAYS_BEFORE * DAY_MS),
    end: new Date(now.getTime() + TRACK_DAYS_AFTER * DAY_MS),
  };
}

const isClosed = (status: ApplicationStatus) =>
  status === "REJECTED" || status === "WITHDRAWN";

/** The line runs from applying until the application closes. */
const isOnLine = (status: ApplicationStatus) =>
  status !== "UNKNOWN" && status !== "SAVED" && !isClosed(status);

/**
 * An application's history as a line through time, replayed the same way as
 * its status. Events within a day of each other share a mark, since they would
 * overlap; an offer or a closing takes the mark over.
 */
export function applicationTrack(
  events: readonly StatusEvent[],
  now: Date,
): ApplicationTrack {
  const byId = new Map(events.map((event) => [event.id, event]));
  const steps = deriveApplicationState(events).transitions.map(
    ({ eventId, before, after }) => ({
      event: byId.get(eventId)!,
      before,
      after,
    }),
  );
  const spans: TrackSpan[] = [];
  const marks: TrackMark[] = [];

  steps.forEach(({ event, before, after }, index) => {
    const start = event.occurredAt;
    const end = steps[index + 1]?.event.occurredAt ?? now;
    if (isOnLine(after) && end > start) {
      const last = spans.at(-1);
      const continues =
        last?.status === after && last.end.getTime() === start.getTime();
      if (continues) last.end = end;
      else spans.push({ status: after, start, end });
    }

    if (isClosed(before) && isClosed(after)) return;
    const kind = isClosed(after)
      ? "closed"
      : after === "OFFER" && before !== "OFFER"
        ? "offer"
        : event.sourceType === "MANUAL"
          ? "manual"
          : "automatic";
    const last = marks.at(-1);
    const overlaps =
      last !== undefined && start.getTime() - last.at.getTime() < DAY_MS;
    if (!overlaps) marks.push({ at: start, kind });
    else if (kind === "closed" || kind === "offer") {
      marks[marks.length - 1] = { at: start, kind };
    }
  });

  return { spans, marks };
}
