import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { applications, reviewItems } from "@/server/db/schema";
import { getResumeFunnels } from "@/server/services/analytics";
import {
  changeApplicationStatus,
  changeApplicationStatuses,
  createApplication,
  getApplication,
  newApplicationValues,
  setApplicationResumes,
} from "@/server/services/applications";
import {
  DuplicateResumeError,
  NotFoundError,
  ResumeLimitError,
} from "@/server/services/errors";
import {
  processApplicationEvent,
  recomputeApplicationState,
  revertStatusChanges,
} from "@/server/services/events";
import {
  addResume,
  deleteResume,
  listResumes,
  MAX_RESUMES,
  putResumeInUse,
  renameResume,
} from "@/server/services/resumes";
import { mergeDuplicate } from "@/server/services/review";
import { createTestDatabase, type TestDatabase } from "../helpers/database";
import { createTestUser, daysAgo } from "../helpers/fixtures";

let testDb: TestDatabase;
let userId: string;

beforeAll(async () => {
  testDb = await createTestDatabase();
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  userId = await createTestUser(testDb.db);
});

const add = (name: string, owner = userId) =>
  addResume(owner, { name }, testDb.db);

const apply = (
  companyName: string,
  input: Partial<Parameters<typeof createApplication>[1]> = {},
  owner = userId,
) =>
  createApplication(
    owner,
    { companyName, jobTitle: "Software Engineer", ...input },
    testDb.db,
  );

const resumeOf = async (applicationId: string) =>
  (await getApplication(userId, applicationId, testDb.db)).resume?.name ?? null;

const confirmByEmail = (applicationId: string, occurredAt: Date) =>
  processApplicationEvent(
    {
      userId,
      applicationId,
      type: "APPLICATION_CONFIRMATION_RECEIVED",
      occurredAt,
      sourceType: "EMAIL",
      confidence: 0.99,
      dedupeKey: `email:${crypto.randomUUID()}`,
    },
    testDb.db,
  );

/** An application the way email creates one: a row, then its first event. */
async function applyByEmail(companyName: string, occurredAt: Date) {
  const [row] = await testDb.db
    .insert(applications)
    .values(
      newApplicationValues(userId, {
        companyName,
        jobTitle: "Software Engineer",
        status: "APPLIED",
      }),
    )
    .returning({ id: applications.id });
  await confirmByEmail(row!.id, occurredAt);
  return row!.id;
}

describe("the list of resumes", () => {
  it("puts the first one in use, and keeps it when another is added", async () => {
    await add("  General SWE ");
    await add("Cloud");
    expect(await listResumes(userId, testDb.db)).toMatchObject([
      { name: "General SWE", inUse: true },
      { name: "Cloud", inUse: false },
    ]);
  });

  it("has one in use at a time", async () => {
    await add("General SWE");
    const cloud = await add("Cloud");
    await putResumeInUse(userId, cloud.id, testDb.db);
    expect(
      (await listResumes(userId, testDb.db)).map(({ inUse }) => inUse),
    ).toEqual([false, true]);
  });

  it("refuses a name that is blank or already taken", async () => {
    const general = await add("General SWE");
    const cloud = await add("Cloud");
    await expect(add(" ")).rejects.toThrow("Name the resume.");
    await expect(add("general swe")).rejects.toThrow(DuplicateResumeError);
    await expect(
      renameResume(userId, cloud.id, { name: "General SWE" }, testDb.db),
    ).rejects.toThrow(DuplicateResumeError);
    // Changing only the case of its own name is fine.
    await renameResume(userId, general.id, { name: "General swe" }, testDb.db);
    expect((await listResumes(userId, testDb.db))[0]!.name).toBe("General swe");
  });

  it("stops at the limit", async () => {
    for (let i = 0; i < MAX_RESUMES; i++) await add(`Resume ${i}`);
    await expect(add("One more")).rejects.toThrow(ResumeLimitError);
  });

  it("is only the person's own to change", async () => {
    const other = await createTestUser(testDb.db);
    const theirs = await add("Theirs", other);
    const mine = await add("Mine");
    for (const change of [
      renameResume(userId, theirs.id, { name: "Taken" }, testDb.db),
      putResumeInUse(userId, theirs.id, testDb.db),
      deleteResume(userId, theirs.id, testDb.db),
    ]) {
      await expect(change).rejects.toThrow(NotFoundError);
    }
    expect(await listResumes(other, testDb.db)).toEqual([theirs]);
    // The failed switch didn't leave the person without one in use.
    expect(await listResumes(userId, testDb.db)).toEqual([mine]);
  });
});

describe("the resume an application was sent with", () => {
  it("is the one in use, however the application was added", async () => {
    await add("General SWE");
    const manual = await apply("Ramp");
    const emailed = await applyByEmail("Stripe", new Date());
    expect(await resumeOf(manual.id)).toBe("General SWE");
    expect(await resumeOf(emailed)).toBe("General SWE");
  });

  it("is left blank for one sent before that resume was in use", async () => {
    await add("General SWE");
    const manual = await apply("Ramp", { appliedAt: daysAgo(3) });
    const emailed = await applyByEmail("Stripe", daysAgo(60));
    expect(await resumeOf(manual.id)).toBeNull();
    expect(await resumeOf(emailed)).toBeNull();
  });

  it("is recorded when a saved job is sent, not when it is saved", async () => {
    await add("General SWE");
    const emailed = await apply("Ramp", { status: "SAVED" });
    const moved = await apply("Stripe", { status: "SAVED" });
    expect(await resumeOf(emailed.id)).toBeNull();
    expect(await resumeOf(moved.id)).toBeNull();
    await confirmByEmail(emailed.id, new Date());
    await changeApplicationStatus(userId, moved.id, "APPLIED", testDb.db);
    expect(await resumeOf(emailed.id)).toBe("General SWE");
    expect(await resumeOf(moved.id)).toBe("General SWE");
  });

  it("goes away again when moving a saved job to Applied is undone", async () => {
    const general = await add("General SWE");
    const ids = [
      (await apply("Ramp", { status: "SAVED" })).id,
      (await apply("Stripe", { status: "SAVED" })).id,
    ];
    const sent = async () =>
      (await getResumeFunnels(userId, testDb.db)).get(general.id)?.applications;

    const events = await changeApplicationStatuses(
      userId,
      ids,
      "APPLIED",
      testDb.db,
    );
    expect(await sent()).toBe(2);

    await revertStatusChanges(userId, events, testDb.db);
    for (const id of ids) {
      expect(await getApplication(userId, id, testDb.db)).toMatchObject({
        application: { currentStatus: "SAVED", appliedAt: null },
        resume: null,
      });
    }
    expect(await sent()).toBeUndefined();
  });

  it("stays blank when it was left blank on purpose", async () => {
    await add("General SWE");
    const { id } = await apply("Ramp", { resumeVersionId: null });
    expect(await resumeOf(id)).toBeNull();
    // News about it later doesn't fill it in.
    await testDb.db.transaction((tx) =>
      recomputeApplicationState(tx, userId, id),
    );
    expect(await resumeOf(id)).toBeNull();
  });

  it("doesn't change when another resume is put in use", async () => {
    await add("General SWE");
    const cloud = await add("Cloud");
    const before = await apply("Ramp");
    await putResumeInUse(userId, cloud.id, testDb.db);
    const after = await apply("Stripe");
    expect(await resumeOf(before.id)).toBe("General SWE");
    expect(await resumeOf(after.id)).toBe("Cloud");
  });

  it("is forgotten with the resume, and the application stays", async () => {
    const general = await add("General SWE");
    const { id } = await apply("Ramp");
    await deleteResume(userId, general.id, testDb.db);
    expect(await resumeOf(id)).toBeNull();
  });

  it("survives merging a duplicate that had it", async () => {
    const keep = await apply("Ramp", { appliedAt: daysAgo(1) });
    await add("General SWE");
    const duplicate = await apply("Ramp");
    const [item] = await testDb.db
      .insert(reviewItems)
      .values({
        userId,
        kind: "POSSIBLE_DUPLICATE",
        applicationId: duplicate.id,
        candidateApplicationId: keep.id,
        dedupeKey: `duplicate:${crypto.randomUUID()}`,
      })
      .returning({ id: reviewItems.id });
    await mergeDuplicate(userId, item!.id, testDb.db);
    expect(await resumeOf(keep.id)).toBe("General SWE");
  });
});

describe("setApplicationResumes", () => {
  it("sets several at once and gives back what undoes it", async () => {
    const general = await add("General SWE");
    const cloud = await add("Cloud");
    const recent = await apply("Ramp");
    const old = await apply("Stripe", { appliedAt: daysAgo(40) });

    const previous = await setApplicationResumes(
      userId,
      [recent, old].map(({ id }) => ({
        applicationId: id,
        resumeVersionId: cloud.id,
      })),
      testDb.db,
    );
    expect(await resumeOf(recent.id)).toBe("Cloud");
    expect(await resumeOf(old.id)).toBe("Cloud");
    expect(new Set(previous)).toEqual(
      new Set([
        { applicationId: recent.id, resumeVersionId: general.id },
        { applicationId: old.id, resumeVersionId: null },
      ]),
    );

    await setApplicationResumes(userId, previous, testDb.db);
    expect(await resumeOf(recent.id)).toBe("General SWE");
    expect(await resumeOf(old.id)).toBeNull();
  });

  it("never uses or touches what belongs to someone else", async () => {
    const other = await createTestUser(testDb.db);
    const theirs = await add("Theirs", other);
    const theirApplication = await apply("Ramp", {}, other);
    const mine = await add("Mine");
    const { id } = await apply("Stripe", { resumeVersionId: null });

    await expect(
      setApplicationResumes(
        userId,
        [{ applicationId: id, resumeVersionId: theirs.id }],
        testDb.db,
      ),
    ).rejects.toThrow(NotFoundError);
    expect(await resumeOf(id)).toBeNull();

    const previous = await setApplicationResumes(
      userId,
      [{ applicationId: theirApplication.id, resumeVersionId: mine.id }],
      testDb.db,
    );
    expect(previous).toEqual([]);
    const [untouched] = await testDb.db
      .select()
      .from(applications)
      .where(eq(applications.id, theirApplication.id));
    expect(untouched!.resumeVersionId).toBe(theirs.id);
  });
});

describe("getResumeFunnels", () => {
  it("counts what was sent with each resume and how far it got", async () => {
    const old = await apply("Stripe", { appliedAt: daysAgo(40) });
    await changeApplicationStatus(userId, old.id, "INTERVIEW", testDb.db);
    const general = await add("General SWE");
    const ramp = await apply("Ramp");
    await changeApplicationStatus(userId, ramp.id, "INTERVIEW", testDb.db);
    await apply("Figma");
    await apply("Linear", { status: "SAVED", resumeVersionId: general.id });

    const funnels = await getResumeFunnels(userId, testDb.db);
    // The saved job hasn't been sent, so it doesn't count.
    expect(funnels.get(general.id)).toMatchObject({
      applications: 2,
      responses: 1,
      interviews: 1,
    });
    expect(funnels.get(null)).toMatchObject({ applications: 1, interviews: 1 });
  });
});
