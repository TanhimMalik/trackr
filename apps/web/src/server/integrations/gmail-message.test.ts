import { describe, expect, it } from "vitest";
import { backfillQuery } from "./gmail-query";
import {
  calendarStart,
  parseAddress,
  toEmailContent,
  toEmailMetadata,
  type GmailMessage,
} from "./gmail-message";

const b64 = (text: string) => Buffer.from(text, "utf8").toString("base64url");

const message: GmailMessage = {
  id: "m1",
  threadId: "t1",
  labelIds: ["INBOX", "CATEGORY_UPDATES"],
  snippet: "Thanks for applying to Northwind Labs&#39; Platform team",
  internalDate: "1791460800000",
  payload: {
    mimeType: "multipart/mixed",
    headers: [
      {
        name: "From",
        value: '"Northwind Labs Hiring Team" <No-Reply@us.greenhouse-mail.io>',
      },
      { name: "Subject", value: "Thank you for applying to Northwind Labs" },
    ],
    parts: [
      {
        mimeType: "multipart/alternative",
        parts: [
          {
            mimeType: "text/html",
            body: {
              data: b64(
                '<p>Hi Sam,</p><p>See the <a href="https://job-boards.greenhouse.io/northwindlabs/jobs/4012345">posting</a>.</p>',
              ),
            },
          },
        ],
      },
      {
        mimeType: "text/calendar",
        body: {
          data: b64("BEGIN:VEVENT\r\nDTSTART:20261015T180000Z\r\nEND:VEVENT"),
        },
      },
    ],
  },
};

describe("Gmail messages", () => {
  it("reads sender, subject, snippet and labels as metadata", () => {
    expect(toEmailMetadata(message, { knownThread: true })).toEqual({
      fromName: "Northwind Labs Hiring Team",
      fromEmail: "no-reply@us.greenhouse-mail.io",
      subject: "Thank you for applying to Northwind Labs",
      snippet: "Thanks for applying to Northwind Labs' Platform team",
      labels: ["INBOX", "CATEGORY_UPDATES"],
      hasListUnsubscribe: false,
      knownThread: true,
    });
  });

  it("reads the body as text with its links and calendar invitation", () => {
    const content = toEmailContent(message, toEmailMetadata(message));
    expect(content.body).toBe("Hi Sam,\nSee the posting .");
    expect(content.links).toEqual([
      "https://job-boards.greenhouse.io/northwindlabs/jobs/4012345",
    ]);
    expect(content.calendarStart).toBe("2026-10-15T18:00:00.000Z");
  });

  it("parses addresses with and without a display name", () => {
    expect(parseAddress("Priya Raman <Priya@Fabrikam.example>")).toEqual({
      name: "Priya Raman",
      email: "priya@fabrikam.example",
    });
    expect(parseAddress("jobs@globex.example")).toEqual({
      name: null,
      email: "jobs@globex.example",
    });
  });

  it("reads calendar times in the zone they name", () => {
    const invite = (start: string) =>
      [
        "BEGIN:VCALENDAR",
        "BEGIN:VTIMEZONE",
        "TZID:America/New_York",
        "BEGIN:DAYLIGHT",
        "DTSTART:19700308T020000",
        "END:DAYLIGHT",
        "END:VTIMEZONE",
        "BEGIN:VEVENT",
        start,
        "DTEND;TZID=America/New_York:20261015T150000",
        "END:VEVENT",
        "END:VCALENDAR",
      ].join("\r\n");
    const twoInNewYork = "2026-10-15T18:00:00.000Z";
    for (const start of [
      "DTSTART:20261015T180000Z",
      "DTSTART;TZID=America/New_York:20261015T140000",
      "DTSTART;VALUE=DATE-TIME;TZID=America/New_York:20261015T140000",
      'DTSTART;TZID="Eastern Standard Time":20261015T140000',
      "DTSTART;TZID=Eastern Standard Time:20261015T140000",
      "DTSTART;TZID=Pacific Standard Time:20261015T110000",
    ]) {
      expect(calendarStart(invite(start)), start).toBe(twoInNewYork);
    }
    // No zone, one it doesn't know, or no time at all: left for the person.
    for (const start of [
      "DTSTART:20261015T140000",
      "DTSTART;TZID=Custom Zone 1:20261015T140000",
      "DTSTART;VALUE=DATE:20261015",
    ]) {
      expect(calendarStart(invite(start)), start).toBeNull();
    }
  });

  it("doesn't read a canceled invitation as a time to be there", () => {
    const event = "BEGIN:VEVENT\r\nDTSTART:20261015T180000Z\r\nEND:VEVENT";
    expect(calendarStart(`METHOD:REQUEST\r\n${event}`)).not.toBeNull();
    expect(calendarStart(`METHOD:CANCEL\r\n${event}`)).toBeNull();
    expect(
      calendarStart(event.replace("END:", "STATUS:CANCELLED\r\nEND:")),
    ).toBeNull();
  });
});

describe("backfillQuery", () => {
  it("searches recent job mail and skips noise", () => {
    expect(backfillQuery(1_790_000_000, ["greenhouse.io"])).toBe(
      'after:1790000000 -in:chats -in:spam -in:trash -category:social -category:forums {from:greenhouse.io application applied applying interview candidate candidacy assessment offer recruiter recruiting position role "next steps" "thank you for applying"}',
    );
  });
});
