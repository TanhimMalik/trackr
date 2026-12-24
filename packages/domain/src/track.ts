import type { ApplicationStatus } from "./enums";
import { deriveApplicationState, type StatusEvent } from "./status";

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_DAYS_BEFORE = 48;
const MAX_DAYS_BEFORE = 182;
const DAYS_AFTER = 12;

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

/** Reaches back to where the oldest track starts, from 7 weeks to 6 months. */
export function trackWindow(
  now: Date,
  tracks: readonly ApplicationTrack[] = [],
): TrackWindow {
  const starts = tracks.flatMap(({ spans }) => spans.slice(0, 1));
  const oldest = Math.max(
    0,
    ...starts.map(({ start }) => (now.getTime() - start.getTime()) / DAY_MS),
  );
  // A day to spare keeps the first mark off the edge.
  const daysBefore = Math.min(
    MAX_DAYS_BEFORE,
    Math.max(MIN_DAYS_BEFORE, oldest + 1),
  );
  return {
    start: new Date(now.getTime() - daysBefore * DAY_MS),
    end: new Date(now.getTime() + DAYS_AFTER * DAY_MS),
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
