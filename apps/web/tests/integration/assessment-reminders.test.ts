import { and, eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { emails, notifications, users } from "@/server/db/schema";
import { REMINDER_SENDER } from "@/server/integrations/resend";
import { createApplication, logActivity } from "@/server/services/applications";
import { sendAssessmentReminders } from "@/server/services/assessment-reminders";
import {
  completeAssessment,
  setAssessmentDue,
} from "@/server/services/assessments";
import { processIncomingEmail } from "@/server/services/email-processing";
import {
  applyEmailReview,
  listOpenReviewItems,
  type EmailReview,
} from "@/server/services/review";
import {
  getAssessmentReminders,
  setAssessmentReminders,
  setTimeZone,
} from "@/server/services/settings";
import { createTestDatabase, type TestDatabase } from "../helpers/database";
import { createTestUser } from "../helpers/fixtures";

let testDb: TestDatabase;
let userId: string;
let email: string;
let applicationId: string;
let eventId: string;

const DUE = { kind: "time", at: "2026-12-29T22:00:00.000Z" };
const DAY_BEFORE = new Date("2026-12-28T23:00:00Z");
const HOURS_BEFORE = new Date("2026-12-29T19:30:00Z");

type Sent = {
  key: string | null;
  from: string;
  to: string;
  subject: string;
  text: string;
};
let outbox: Sent[];
let status = 200;

/** A stand-in for Resend that keeps what it accepts. */
const resend = (async (_url: string, init: RequestInit) => {
  if (status === 200) {
    outbox.push({
      key: new Headers(init.headers).get("idempotency-key"),
      ...(JSON.parse(String(init.body)) as Omit<Sent, "key">),
    });
  }
  return new Response("{}", { status });
}) as typeof fetch;

const remind = (now: Date) =>
  sendAssessmentReminders({ now, fetchImpl: resend }, testDb.db);

const announced = () =>
  testDb.db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.type, "ASSESSMENT_DUE"),
      ),
    );

beforeAll(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  testDb = await createTestDatabase();
});

afterAll(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await testDb.close();
});

beforeEach(async () => {
  outbox = [];
  status = 200;
  userId = await createTestUser(testDb.db);
  email = `${userId}@example.com`;
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://callback.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "key");
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("REMINDER_EMAIL", email.toUpperCase());
  await setTimeZone(userId, "America/New_York", testDb.db);
  ({ id: applicationId } = await createApplication(
    userId,
    {
      companyName: "Fabrikam",
      jobTitle: "Backend Engineer",
      appliedAt: new Date("2026-12-10T12:00:00Z"),
    },
    testDb.db,
  ));
  const { event } = await logActivity(
    userId,
    applicationId,
    {
      type: "ASSESSMENT_RECEIVED",
      occurredAt: "2026-12-20T12:00:00Z",
      due: DUE,
    },
    testDb.db,
  );
  eventId = event.id;
});

describe("sendAssessmentReminders", () => {
  it("emails once a day ahead and once three hours ahead", async () => {
    expect(await remind(new Date("2026-12-28T21:00:00Z"))).toBe(0);

    expect(await remind(DAY_BEFORE)).toBe(1);
    expect(await remind(DAY_BEFORE)).toBe(0);
    expect(outbox).toEqual([
      {
        key: expect.stringContaining(userId),
        from: `Callback <${REMINDER_SENDER}>`,
        to: email,
        subject: expect.stringMatching(
          /^Fabrikam assessment due Tue, Dec 29 · 5:00\sPM EST$/,
        ),
        text: expect.stringContaining(
          `https://callback.test/applications/${applicationId}`,
        ),
      },
    ]);
    expect(outbox[0]!.text).toContain("Backend Engineer at Fabrikam");

    expect(await remind(HOURS_BEFORE)).toBe(1);
    expect(await remind(HOURS_BEFORE)).toBe(0);
    expect(outbox[1]!.key).not.toBe(outbox[0]!.key);

    expect(await announced()).toMatchObject([
      { applicationId, body: "Backend Engineer", readAt: null },
      { applicationId },
    ]);
  });

  it("sends nothing once it's done, passed, or turned off", async () => {
    await setAssessmentReminders(userId, false, testDb.db);
    expect(await remind(DAY_BEFORE)).toBe(0);
    await setAssessmentReminders(userId, true, testDb.db);
    expect(await remind(new Date(DUE.at))).toBe(0);
    await completeAssessment(userId, applicationId, testDb.db);
    expect(await remind(DAY_BEFORE)).toBe(0);
    expect(outbox).toEqual([]);
  });

  it("starts over when the date changes", async () => {
    await remind(DAY_BEFORE);
    await setAssessmentDue(
      userId,
      eventId,
      { kind: "day", on: "2026-12-31" },
      testDb.db,
    );
    expect(await remind(HOURS_BEFORE)).toBe(0);
    // 9 AM in New York the day before.
    expect(await remind(new Date("2026-12-30T13:59:00Z"))).toBe(0);
    expect(await remind(new Date("2026-12-30T14:00:00Z"))).toBe(1);
    expect(outbox[1]!.subject).toBe("Fabrikam assessment due Dec 31");
  });

  it("tries again on the next run when the email isn't accepted", async () => {
    status = 500;
    expect(await remind(DAY_BEFORE)).toBe(0);
    expect(await announced()).toEqual([]);
    status = 200;
    expect(await remind(DAY_BEFORE)).toBe(1);
    expect(await announced()).toHaveLength(1);
  });

  it("only writes to the one address it can reach", async () => {
    vi.stubEnv("REMINDER_EMAIL", "someone-else@example.com");
    expect(await remind(DAY_BEFORE)).toBe(0);
    expect(
      await getAssessmentReminders({ id: userId, email }, testDb.db),
    ).toBeNull();
    vi.stubEnv("REMINDER_EMAIL", email);
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await remind(DAY_BEFORE)).toBe(0);
    expect(outbox).toEqual([]);
  });

  it("never writes to a demo", async () => {
    await testDb.db
      .update(users)
      .set({ isDemo: true })
      .where(eq(users.id, userId));
    expect(await remind(DAY_BEFORE)).toBe(0);
  });
});

describe("assessments that arrive by email", () => {
  const deliver = async (fromEmail: string, subject: string, body: string) => {
    const id = crypto.randomUUID();
    const { outcome } = await processIncomingEmail(
      testDb.db,
      { userId, integrationId: null },
      {
        ref: { id, threadId: id },
        receivedAt: new Date("2026-12-28T20:00:00Z"),
        metadata: {
          fromName: null,
          fromEmail,
          subject,
          snippet: body.slice(0, 160),
          labels: ["INBOX"],
          hasListUnsubscribe: false,
        },
        loadContent: async (metadata) => ({
          ...metadata,
          body,
          links: [],
          calendarStart: null,
        }),
      },
    );
    const [row] = await testDb.db
      .select()
      .from(emails)
      .where(eq(emails.gmailMessageId, id));
    return { outcome, row: row! };
  };

  it("are reminded about while in Review, and not again once confirmed", async () => {
    await completeAssessment(userId, applicationId, testDb.db);
    for (const jobTitle of ["Data Engineer", "Web Engineer"]) {
      await createApplication(
        userId,
        {
          companyName: "Contoso",
          jobTitle,
          appliedAt: new Date("2026-12-10T12:00:00Z"),
        },
        testDb.db,
      );
    }
    const { outcome } = await deliver(
      "noreply@shl.com",
      "Action Required: Complete your Contoso skills assessment",
      "Hello Sam, please complete your skills assessment within 24 hours.",
    );
    expect(outcome).toBe("review");

    expect(await remind(DAY_BEFORE)).toBe(1);
    expect(outbox[0]!.subject).toMatch(/^Contoso assessment due around /);
    expect(outbox[0]!.text).toContain("https://callback.test/review");

    const [review] = (await listOpenReviewItems(
      userId,
      testDb.db,
    )) as EmailReview[];
    await applyEmailReview(userId, review!.id, testDb.db);
    expect(await remind(DAY_BEFORE)).toBe(0);
  });

  it("don't include Callback's own reminders", async () => {
    await remind(DAY_BEFORE);
    const { subject, text } = outbox[0]!;
    // From anyone else, the same words would count as job email.
    expect(
      (await deliver("jobs@fabrikam.example", subject, text)).outcome,
    ).not.toBe("ignored");
    const { outcome, row } = await deliver(REMINDER_SENDER, subject, text);
    expect(outcome).toBe("ignored");
    expect(row.subject).toBeNull();
  });
});

describe("the time zone for reminders", () => {
  it("is saved only when it's real", async () => {
    await expect(
      setTimeZone(userId, "Mars/Olympus", testDb.db),
    ).rejects.toThrow();
    expect(
      await getAssessmentReminders({ id: userId, email }, testDb.db),
    ).toEqual({ enabled: true, timeZone: "America/New_York" });
  });
});
