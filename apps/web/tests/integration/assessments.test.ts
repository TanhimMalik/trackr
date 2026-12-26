import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { applicationEvents, applications } from "@/server/db/schema";
import { createApplication, logActivity } from "@/server/services/applications";
import {
  completeAssessment,
  listAssessments,
  setAssessmentDue,
} from "@/server/services/assessments";
import { seedDemoWorkspace } from "@/server/services/demo-workspace";
import { processIncomingEmail } from "@/server/services/email-processing";
import { NotFoundError } from "@/server/services/errors";
import { revertEvent } from "@/server/services/events";
import {
  applyEmailReview,
  listOpenReviewItems,
  type EmailReview,
} from "@/server/services/review";
import { createTestDatabase, type TestDatabase } from "../helpers/database";
import { createTestUser, daysAgo } from "../helpers/fixtures";

let testDb: TestDatabase;
let userId: string;
let applicationId: string;
const now = new Date();
const inDays = (days: number) => daysAgo(-days, now);
const counted = (at: Date) => ({ kind: "counted", at: at.toISOString() });

beforeAll(async () => {
  testDb = await createTestDatabase();
});

afterAll(async () => {
  await testDb.close();
});

const apply = (jobTitle = "Backend Engineer") =>
  createApplication(
    userId,
    { companyName: "Fabrikam", jobTitle, appliedAt: daysAgo(20) },
    testDb.db,
  );

beforeEach(async () => {
  userId = await createTestUser(testDb.db);
  ({ id: applicationId } = await apply());
});

const deliver = (body: string, receivedAt: Date) => {
  const id = crypto.randomUUID();
  return processIncomingEmail(
    testDb.db,
    { userId, integrationId: null },
    {
      ref: { id, threadId: id },
      receivedAt,
      metadata: {
        fromName: "Fabrikam",
        fromEmail: "noreply@shl.com",
        subject: "Action Required: Complete your Fabrikam skills assessment",
        snippet: body,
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
};
const list = (user = userId) => listAssessments(user, { now }, testDb.db);

const INVITE =
  "Hello Sam, please complete your skills assessment within 5 days.";

describe("assessments from email", () => {
  it("are listed with the date the email gives", async () => {
    expect(await deliver(INVITE, daysAgo(2, now))).toEqual({
      outcome: "applied",
      applicationId,
    });
    const { waiting, inReview } = await list();
    expect(waiting).toEqual([
      expect.objectContaining({
        applicationId,
        companyName: "Fabrikam",
        due: counted(inDays(3)),
      }),
    ]);
    expect(inReview).toEqual([]);
  });

  it("keep their deadline through reminders", async () => {
    await deliver(INVITE, daysAgo(2, now));
    await deliver(INVITE, daysAgo(1, now));
    expect((await list()).waiting).toMatchObject([{ due: counted(inDays(3)) }]);
    await deliver("Your test link expires in 24 hours.", now);
    expect((await list()).waiting).toMatchObject([{ due: counted(inDays(1)) }]);
  });

  it("leave the list a week after the deadline", async () => {
    await deliver(INVITE, daysAgo(11, now));
    expect((await list()).waiting).toHaveLength(1);
    expect(
      (await listAssessments(userId, { now: inDays(2) }, testDb.db)).waiting,
    ).toEqual([]);
  });

  it("are listed for two weeks without a date", async () => {
    const body = "Hello Sam, your skills assessment is ready.";
    await deliver(body, daysAgo(13, now));
    expect((await list()).waiting).toMatchObject([{ due: null }]);
    expect(
      (await listAssessments(userId, { now: inDays(2) }, testDb.db)).waiting,
    ).toEqual([]);
  });

  it("wait in Review with their date when it isn't clear where they go", async () => {
    await apply("Data Engineer");
    expect((await deliver(INVITE, daysAgo(2, now))).outcome).toBe("review");
    await deliver(INVITE, daysAgo(1, now));

    // Two emails, one assessment.
    const { waiting, inReview } = await list();
    expect(waiting).toEqual([]);
    expect(inReview).toEqual([
      expect.objectContaining({
        companyName: "Fabrikam",
        due: counted(inDays(3)),
      }),
    ]);

    const items = (await listOpenReviewItems(
      userId,
      testDb.db,
    )) as EmailReview[];
    const first = items.find(({ id }) => id === inReview[0]!.id)!;
    expect(first.due).toEqual(counted(inDays(3)));
    expect(first.candidate).not.toBeNull();
    await applyEmailReview(userId, first.id, testDb.db);
    const after = await list();
    expect(after.waiting).toMatchObject([{ due: counted(inDays(3)) }]);
    // The other email is about the same one.
    expect(after.inReview).toEqual([]);
  });
});

describe("finishing an assessment", () => {
  it("takes it off the list without changing the stage, and can be undone", async () => {
    await deliver(INVITE, daysAgo(2, now));
    const { eventId } = await completeAssessment(
      userId,
      applicationId,
      testDb.db,
    );
    expect((await list()).waiting).toEqual([]);
    const [application] = await testDb.db
      .select({ status: applications.currentStatus })
      .from(applications)
      .where(eq(applications.id, applicationId));
    expect(application!.status).toBe("ASSESSMENT");

    await revertEvent(userId, eventId, testDb.db);
    expect((await list()).waiting).toHaveLength(1);
  });

  it("only works on the person's own applications", async () => {
    const other = await createTestUser(testDb.db);
    await expect(
      completeAssessment(other, applicationId, testDb.db),
    ).rejects.toThrow(NotFoundError);
  });
});

describe("setting the date by hand", () => {
  it("replaces the email's date, and later emails leave it alone", async () => {
    await deliver(INVITE, daysAgo(2, now));
    const [open] = (await list()).waiting;
    const due = { kind: "day", on: inDays(9).toISOString().slice(0, 10) };
    await setAssessmentDue(userId, open!.eventId, due, testDb.db);
    await deliver("Your test link expires in 24 hours.", daysAgo(1, now));
    expect((await list()).waiting).toMatchObject([{ due }]);

    await setAssessmentDue(userId, open!.eventId, null, testDb.db);
    expect((await list()).waiting).toMatchObject([{ due: null }]);
  });

  it("refuses someone else's assessment, other events and bad dates", async () => {
    await deliver(INVITE, daysAgo(2, now));
    const [open] = (await list()).waiting;
    const other = await createTestUser(testDb.db);
    const due = { kind: "day", on: "2027-01-05" };
    await expect(
      setAssessmentDue(other, open!.eventId, due, testDb.db),
    ).rejects.toThrow(NotFoundError);
    expect(await list(other)).toEqual({ waiting: [], inReview: [] });

    const [submitted] = await testDb.db
      .select({ id: applicationEvents.id })
      .from(applicationEvents)
      .where(
        and(
          eq(applicationEvents.applicationId, applicationId),
          eq(applicationEvents.eventType, "APPLICATION_SUBMITTED"),
        ),
      );
    await expect(
      setAssessmentDue(userId, submitted!.id, due, testDb.db),
    ).rejects.toThrow(NotFoundError);
    await expect(
      setAssessmentDue(
        userId,
        open!.eventId,
        { kind: "day", on: "2027-02-30" },
        testDb.db,
      ),
    ).rejects.toThrow();
  });

  it("is kept when an assessment is logged with one", async () => {
    const due = { kind: "day", on: inDays(4).toISOString().slice(0, 10) };
    await logActivity(
      userId,
      applicationId,
      {
        type: "ASSESSMENT_RECEIVED",
        occurredAt: daysAgo(1, now).toISOString(),
        due,
      },
      testDb.db,
    );
    await deliver(INVITE, now);
    expect((await list()).waiting).toMatchObject([{ due }]);
  });
});

it("shows one in the demo", async () => {
  const demo = await createTestUser(testDb.db);
  await seedDemoWorkspace(demo, { now }, testDb.db);
  const { waiting } = await list(demo);
  expect(waiting.map(({ companyName }) => companyName)).toEqual(["Dropbox"]);
  expect(waiting[0]!.due).toMatchObject({ kind: "counted" });
});
