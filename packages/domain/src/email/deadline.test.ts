import { describe, expect, it } from "vitest";
import { extractDeadline } from "./deadline";

// A Thursday, 11:30 in New York.
const received = new Date("2026-10-08T15:30:00Z");

const read = (
  body: string,
  { subject = "Your assessment", at = received } = {},
) => extractDeadline({ subject, body }, at);
const counted = (at: string) => ({ kind: "counted", at });
const day = (on: string) => ({ kind: "day", on });
const time = (at: string) => ({ kind: "time", at });

describe("extractDeadline", () => {
  it.each([
    [
      "You'll have 5 days to complete your coding challenge.",
      "2026-10-13T15:30:00.000Z",
    ],
    [
      "You will have three days from the day you receive this email to complete the test.",
      "2026-10-11T15:30:00.000Z",
    ],
    [
      "Please submit the assessment within 48 hours of receiving the assessment email.",
      "2026-10-10T15:30:00.000Z",
    ],
    [
      "We ask that you complete the test within five (5) days of receipt.",
      "2026-10-13T15:30:00.000Z",
    ],
    [
      "This assessment link will remain valid for 7 days, but we suggest completing it soon.",
      "2026-10-15T15:30:00.000Z",
    ],
    ["Your HackerRank link expires in 12 hours.", "2026-10-09T03:30:00.000Z"],
    [
      "Please complete the assessment within 5 days and our team will review it.",
      "2026-10-13T15:30:00.000Z",
    ],
    ["Within a week, please complete the test.", "2026-10-15T15:30:00.000Z"],
    // Friday, Monday, Tuesday.
    [
      "Please complete it within three business days.",
      "2026-10-13T15:30:00.000Z",
    ],
  ])("counts from arrival: %s", (body, at) => {
    expect(read(body)).toEqual(counted(at));
  });

  it.each([
    [
      "The invite expires by 9:02pm PDT on Friday, October 16th. You are free to start at any time.",
      "2026-10-17T04:02:00.000Z",
    ],
    [
      "This test expires in 24 hours on: 9:02pm PDT on Friday, October 16th",
      "2026-10-17T04:02:00.000Z",
    ],
    [
      "You can get started at your convenience before October 21st, 1:59 PM PDT using the link.",
      "2026-10-21T20:59:00.000Z",
    ],
    [
      "Deadline: Nov. 4, 2026 at 5 p.m. Eastern Time",
      "2026-11-04T22:00:00.000Z",
    ],
    [
      "Submit your assignment by 2026-10-20 17:00 UTC.",
      "2026-10-20T17:00:00.000Z",
    ],
  ])("reads a stated time: %s", (body, at) => {
    expect(read(body)).toEqual(time(at));
  });

  it("takes EST in October as New York's clock, which is an hour sooner", () => {
    expect(
      read("The invite expires by 3:59pm EST on Wednesday, October 21st."),
    ).toEqual(time("2026-10-21T19:59:00.000Z"));
  });

  it.each([
    ["Please complete the test by October 15.", "2026-10-15"],
    ["The assessment is due on Monday, 19 October.", "2026-10-19"],
    ["Please finish the challenge by 10/21.", "2026-10-21"],
    ["Please finish the challenge by 21/10/2026.", "2026-10-21"],
    // A time without a zone could be anyone's.
    ["Please complete the test by 11:59 PM on October 15.", "2026-10-15"],
  ])("reads a stated day: %s", (body, on) => {
    expect(read(body)).toEqual(day(on));
  });

  it("works out the year around New Year", () => {
    const at = new Date("2026-12-28T15:00:00Z");
    expect(read("Please complete the test by January 4.", { at })).toEqual(
      day("2027-01-04"),
    );
  });

  it("prefers a stated date to a counted one, and the soonest of several", () => {
    expect(
      read(
        "You'll have 14 days to complete the test. Please submit it by October 19. The link expires on October 22.",
      ),
    ).toEqual(day("2026-10-19"));
  });

  it("reads the subject, and text wrapped over lines", () => {
    expect(
      read("Good luck!", { subject: "Reminder: your test expires in 2 days" }),
    ).toEqual(counted("2026-10-10T15:30:00.000Z"));
    expect(read("Please complete the\nassessment within\n7 days.")).toEqual(
      counted("2026-10-15T15:30:00.000Z"),
    );
  });

  it.each([
    "Someone from support will respond within three business days.",
    "Once you complete the assessment, we will get back to you within 3 days.",
    "After you finish the test you will hear from us by October 20.",
    "As soon as you complete the assessment you will receive your results in the next 1 to 2 hours.",
    "You should hear back within 1-2 days of completing the assessment.",
    "Our team reviews every submission within 5 days of completing it.",
    "You will have 3 hours to complete the assessment.",
    "The test takes 90 minutes.",
    "You'll have 5 days to submit it once you open the link.",
    "Please complete the test by 3/4.",
    "Please complete the test by October 1.",
    "You must be graduating before June 2027 to take the assessment.",
    "The internship starts on January 11 and runs for 12 weeks.",
    "Please complete the assessment at your earliest convenience.",
    "Please complete the test by February 30.",
  ])("leaves out what isn't clearly a deadline: %s", (body) => {
    expect(read(body)).toBeNull();
  });
});
