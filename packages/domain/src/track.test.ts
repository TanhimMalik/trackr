import { describe, expect, it } from "vitest";
import type { ApplicationEventType } from "./enums";
import type { StatusEvent } from "./status";
import { applicationTrack, trackWindow } from "./track";

const day = (d: number, hour = 12) => new Date(Date.UTC(2026, 9, d, hour));
const NOW = day(30);

let sequence = 0;
function event(
  type: ApplicationEventType,
  occurredAt: Date,
  overrides: Partial<StatusEvent> = {},
): StatusEvent {
  sequence += 1;
  return {
    id: `evt-${String(sequence).padStart(4, "0")}`,
    type,
    occurredAt,
    recordedAt: occurredAt,
    sourceType: "EMAIL",
    ...overrides,
  };
}

describe("applicationTrack", () => {
  it("draws one span per status, the last one running until now", () => {
    const { spans } = applicationTrack(
      [
        event("APPLICATION_SUBMITTED", day(1)),
        event("ASSESSMENT_RECEIVED", day(5)),
        event("INTERVIEW_REQUESTED", day(12)),
        event("INTERVIEW_SCHEDULED", day(14)),
      ],
      NOW,
    );
    expect(spans).toEqual([
      { status: "APPLIED", start: day(1), end: day(5) },
      { status: "ASSESSMENT", start: day(5), end: day(12) },
      { status: "INTERVIEW", start: day(12), end: NOW },
    ]);
  });

  it("ends the line when the application closes, ignoring later emails", () => {
    const track = applicationTrack(
      [
        event("APPLICATION_SUBMITTED", day(1)),
        event("REJECTION_RECEIVED", day(9)),
        event("REJECTION_RECEIVED", day(15)),
      ],
      NOW,
    );
    expect(track.spans).toEqual([
      { status: "APPLIED", start: day(1), end: day(9) },
    ]);
    expect(track.marks.map((mark) => mark.kind)).toEqual([
      "automatic",
      "closed",
    ]);
  });

  it("leaves a gap while a reopened application was closed", () => {
    const { spans } = applicationTrack(
      [
        event("APPLICATION_SUBMITTED", day(1)),
        event("REJECTION_RECEIVED", day(9)),
        event("STATUS_OVERRIDDEN", day(20), {
          sourceType: "MANUAL",
          metadata: { toStatus: "APPLIED" },
        }),
      ],
      NOW,
    );
    expect(spans).toEqual([
      { status: "APPLIED", start: day(1), end: day(9) },
      { status: "APPLIED", start: day(20), end: NOW },
    ]);
  });

  it("marks a saved job without starting its line", () => {
    const saved = event("JOB_SAVED", day(3), { sourceType: "MANUAL" });
    expect(applicationTrack([saved], NOW)).toEqual({
      spans: [],
      marks: [{ at: day(3), kind: "manual" }],
    });
  });

  it("shares a mark within a day, unless it was an offer or a closing", () => {
    const { marks } = applicationTrack(
      [
        event("APPLICATION_SUBMITTED", day(1, 14)),
        event("APPLICATION_CONFIRMATION_RECEIVED", day(1, 15)),
        event("INTERVIEW_SCHEDULED", day(10, 9)),
        event("OFFER_RECEIVED", day(10, 17)),
      ],
      NOW,
    );
    expect(marks).toEqual([
      { at: day(1, 14), kind: "automatic" },
      { at: day(10, 17), kind: "offer" },
    ]);
  });

  it("leaves out undone events", () => {
    const { spans, marks } = applicationTrack(
      [
        event("APPLICATION_SUBMITTED", day(1)),
        event("REJECTION_RECEIVED", day(9), { revertedAt: day(10) }),
      ],
      NOW,
    );
    expect(spans).toEqual([{ status: "APPLIED", start: day(1), end: NOW }]);
    expect(marks).toHaveLength(1);
  });
});

describe("trackWindow", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const appliedDaysAgo = (days: number) =>
    applicationTrack(
      [event("APPLICATION_SUBMITTED", new Date(NOW.getTime() - days * DAY))],
      NOW,
    );
  const daysBack = (...ages: number[]) =>
    (NOW.getTime() -
      trackWindow(NOW, ages.map(appliedDaysAgo)).start.getTime()) /
    DAY;

  it("shows at least seven weeks", () => {
    expect(daysBack()).toBe(48);
    expect(daysBack(3, 20)).toBe(48);
  });

  it("reaches back to the oldest application, up to six months", () => {
    expect(daysBack(20, 100)).toBe(101);
    expect(daysBack(400)).toBe(182);
  });
});
