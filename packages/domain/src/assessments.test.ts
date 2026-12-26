import { describe, expect, it } from "vitest";
import {
  assessmentIsCurrent,
  dueMoment,
  dueReminder,
  openAssessment,
  type AssessmentEvent,
  type Due,
} from "./assessments";

const at = (day: number, hour = 12) => new Date(Date.UTC(2026, 9, day, hour));
const counted = (day: number): Due => ({
  kind: "counted",
  at: at(day).toISOString(),
});
const onDay = (day: number): Due => ({
  kind: "day",
  on: at(day).toISOString().slice(0, 10),
});

const event = (
  type: AssessmentEvent["type"],
  day: number,
  more: Partial<AssessmentEvent> = {},
): AssessmentEvent => ({
  id: `${type}-${day}`,
  type,
  occurredAt: at(day),
  ...more,
});
const received = (
  day: number,
  due?: Due,
  more: Partial<AssessmentEvent> = {},
) => event("ASSESSMENT_RECEIVED", day, { due, ...more });
const done = (day: number) => event("ASSESSMENT_COMPLETED", day);

describe("openAssessment", () => {
  it("is null without an assessment", () => {
    expect(openAssessment([event("APPLICATION_SUBMITTED", 1)])).toBeNull();
  });

  it("keeps the first deadline when a reminder repeats 'within 7 days'", () => {
    expect(
      openAssessment([received(1, counted(8)), received(4, counted(11))]),
    ).toEqual({
      eventId: "ASSESSMENT_RECEIVED-1",
      receivedAt: at(1),
      due: counted(8),
    });
  });

  it("moves sooner when a reminder says so, and to any date an email states", () => {
    expect(
      openAssessment([received(1, counted(8)), received(4, counted(5))])?.due,
    ).toEqual(counted(5));
    expect(
      openAssessment([received(1, counted(8)), received(4, onDay(12))])?.due,
    ).toEqual(onDay(12));
  });

  it("fills in a date from a later email", () => {
    expect(openAssessment([received(1), received(4, onDay(9))])).toEqual({
      eventId: "ASSESSMENT_RECEIVED-4",
      receivedAt: at(1),
      due: onDay(9),
    });
  });

  it("stays the same assessment when an email repeats its date", () => {
    expect(
      openAssessment([received(1, onDay(9)), received(7, onDay(9))])?.eventId,
    ).toBe("ASSESSMENT_RECEIVED-1");
  });

  it("never replaces a date the person set or cleared", () => {
    expect(
      openAssessment([
        received(1, onDay(10), { dueEdited: true }),
        received(4, onDay(6)),
      ])?.due,
    ).toEqual(onDay(10));
    expect(
      openAssessment([
        received(1, undefined, { dueEdited: true }),
        received(4, onDay(6)),
      ])?.due,
    ).toBeNull();
  });

  it("ends when it's done, and starts again only with a new deadline", () => {
    expect(openAssessment([received(1, counted(8)), done(3)])).toBeNull();
    expect(
      openAssessment([received(1, counted(8)), done(3), received(4)]),
    ).toBeNull();
    expect(
      openAssessment([
        received(1, counted(8)),
        done(3),
        received(4, counted(11)),
      ]),
    ).toEqual({
      eventId: "ASSESSMENT_RECEIVED-4",
      receivedAt: at(4),
      due: counted(11),
    });
  });

  it("starts over with a date sent after the last one passed", () => {
    expect(
      openAssessment([received(1, counted(8)), received(10, counted(17))]),
    ).toMatchObject({ receivedAt: at(10), due: counted(17) });
    // Without a new date it is still the one that was missed.
    expect(
      openAssessment([received(1, counted(8)), received(10)]),
    ).toMatchObject({ receivedAt: at(1), due: counted(8) });
    // Weeks later it is about another assessment.
    expect(
      openAssessment([received(1, counted(8)), received(28)]),
    ).toMatchObject({ receivedAt: at(28), due: null });
  });

  it("ends when the application moves on", () => {
    const first = received(1, counted(8));
    expect(openAssessment([first, event("INTERVIEW_REQUESTED", 3)])).toBeNull();
    expect(openAssessment([first, event("REJECTION_RECEIVED", 3)])).toBeNull();
    expect(
      openAssessment([
        first,
        event("STATUS_OVERRIDDEN", 3, { toStatus: "APPLIED" }),
      ]),
    ).toBeNull();
    expect(
      openAssessment([
        first,
        event("STATUS_OVERRIDDEN", 3, { toStatus: "ASSESSMENT" }),
        event("RECRUITER_CONTACT", 4),
      ]),
    ).not.toBeNull();
  });

  it("still asks about an undated assessment after an earlier interview", () => {
    expect(
      openAssessment([event("INTERVIEW_REQUESTED", 1), received(3)]),
    ).not.toBeNull();
  });
});

describe("assessmentIsCurrent", () => {
  it("shows a missed deadline for a week", () => {
    const open = { due: counted(8), receivedAt: at(1) };
    expect(assessmentIsCurrent(open, at(14))).toBe(true);
    expect(assessmentIsCurrent(open, at(16))).toBe(false);
  });

  it("asks about a missing date for two weeks", () => {
    const open = { due: null, receivedAt: at(1) };
    expect(assessmentIsCurrent(open, at(14))).toBe(true);
    expect(assessmentIsCurrent(open, at(16))).toBe(false);
  });
});

it("lets a day run until it has ended everywhere", () => {
  expect(dueMoment(onDay(8))).toEqual(at(9, 12));
});

describe("dueReminder", () => {
  const zone = "America/New_York";
  const reminder = (due: Due, now: string) =>
    dueReminder(due, new Date(now), zone);

  it("comes a day before an exact time, and again three hours before", () => {
    const due: Due = { kind: "time", at: "2026-12-29T22:00:00Z" };
    expect(reminder(due, "2026-12-28T21:59:00Z")).toBeNull();
    expect(reminder(due, "2026-12-28T22:00:00Z")).toBe("day");
    expect(reminder(due, "2026-12-29T18:59:00Z")).toBe("day");
    expect(reminder(due, "2026-12-29T19:00:00Z")).toBe("hours");
    expect(reminder(due, "2026-12-29T22:00:00Z")).toBeNull();
  });

  it("comes once for a deadline counted from the email", () => {
    const due: Due = { kind: "counted", at: "2026-12-29T22:00:00Z" };
    expect(reminder(due, "2026-12-29T00:00:00Z")).toBe("day");
    expect(reminder(due, "2026-12-29T21:00:00Z")).toBe("day");
    expect(reminder(due, "2026-12-29T22:30:00Z")).toBeNull();
  });

  it("comes from 9 AM the day before a day, until that day is over", () => {
    const due: Due = { kind: "day", on: "2026-12-29" };
    expect(reminder(due, "2026-12-28T13:59:00Z")).toBeNull();
    expect(reminder(due, "2026-12-28T14:00:00Z")).toBe("day");
    expect(reminder(due, "2026-12-30T04:59:00Z")).toBe("day");
    expect(reminder(due, "2026-12-30T05:00:00Z")).toBeNull();
  });
});
