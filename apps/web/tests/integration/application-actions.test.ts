import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { Database } from "@/server/db/types";
import { createTestDatabase, type TestDatabase } from "../helpers/database";
import { createTestUser } from "../helpers/fixtures";

// Actions run against PGlite as a signed-in test user.
const context = vi.hoisted(() => ({
  db: undefined as Database | undefined,
  userId: "",
  isDemo: false,
}));
vi.mock("@/server/db/client", () => ({ getDb: () => context.db }));
vi.mock("@/server/auth/session", () => ({
  requireUser: async () => ({
    id: context.userId,
    email: "test@example.com",
    name: null,
    isDemo: context.isDemo,
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const {
  changeApplicationStatusAction,
  changeStatusesAction,
  createApplicationAction,
  deleteApplicationAction,
  deleteApplicationsAction,
  listApplicationSummariesAction,
  restoreEventAction,
  undoEventAction,
  undoEventsAction,
  updateApplicationAction,
  updateNotesAction,
} = await import("@/app/(app)/applications/actions");
const {
  changeApplicationStatus,
  createApplication,
  getApplication,
  listApplications,
  newApplicationValues,
} = await import("@/server/services/applications");
const { DEMO_APPLICATION_LIMIT } =
  await import("@/server/services/demo-workspace");
const { applications } = await import("@/server/db/schema");
const { createApplicationSchema } = await import("@/lib/applications/input");

let testDb: TestDatabase;

beforeAll(async () => {
  testDb = await createTestDatabase();
  context.db = testDb.db;
});

afterAll(async () => {
  await testDb.close();
});

beforeEach(async () => {
  context.userId = await createTestUser(testDb.db);
  context.isDemo = false;
});

const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
};

const validForm = {
  companyName: "Figma",
  jobTitle: "Frontend Engineer",
  status: "ASSESSMENT",
  appliedAt: "2026-10-01T16:00:00.000Z",
  companyWebsite: "figma.com",
  jobUrl: "",
  location: "",
  employmentType: "none",
  salaryMin: "140k",
  salaryMax: "",
  salaryCurrency: "USD",
  source: "REFERRAL",
  sourcePlatform: "none",
  notes: "",
};

describe("createApplicationAction", () => {
  it("creates an application from the form", async () => {
    const result = await createApplicationAction(null, form(validForm));
    expect(result).toEqual({ ok: true, message: "Added Figma." });

    const [application] = await listApplications(context.userId, {}, testDb.db);
    expect(application).toMatchObject({
      companyName: "Figma",
      companyDomain: "figma.com",
      currentStatus: "ASSESSMENT",
      appliedAt: new Date("2026-10-01T16:00:00.000Z"),
      salaryMin: 140_000,
      salaryCurrency: "USD",
      source: "REFERRAL",
      employmentType: null,
      sourcePlatform: "OTHER",
    });
  });

  it("returns a message for each invalid field", async () => {
    const result = await createApplicationAction(
      null,
      form({
        ...validForm,
        companyName: " ",
        jobUrl: "figma",
        salaryMin: "lots",
      }),
    );
    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        companyName: "Enter the company.",
        jobUrl: "Enter a full link, starting with https://",
        salaryMin: "Enter an amount, like 120000 or 120k.",
      },
    });
    expect(await listApplications(context.userId, {}, testDb.db)).toEqual([]);
  });
});

describe("updateApplicationAction", () => {
  it("saves edits without changing the status", async () => {
    await createApplicationAction(null, form(validForm));
    const [created] = await listApplications(context.userId, {}, testDb.db);

    const result = await updateApplicationAction(
      created!.id,
      null,
      form({
        ...validForm,
        jobTitle: "Product Engineer",
        location: "Remote",
        status: "OFFER",
      }),
    );

    expect(result).toEqual({ ok: true, message: "Saved Figma." });
    const { application } = await getApplication(
      context.userId,
      created!.id,
      testDb.db,
    );
    expect(application).toMatchObject({
      jobTitle: "Product Engineer",
      location: "Remote",
      currentStatus: "ASSESSMENT",
    });
  });

  it("does not edit another user's application", async () => {
    await createApplicationAction(null, form(validForm));
    const [mine] = await listApplications(context.userId, {}, testDb.db);

    context.userId = await createTestUser(testDb.db);
    const result = await updateApplicationAction(
      mine!.id,
      null,
      form({ ...validForm, notes: "hijacked" }),
    );
    expect(result).toEqual({
      ok: false,
      error: "This application no longer exists.",
    });
  });
});

describe("updateNotesAction", () => {
  it("saves the notes and nothing else", async () => {
    await createApplicationAction(null, form(validForm));
    const [created] = await listApplications(context.userId, {}, testDb.db);

    expect(
      await updateNotesAction(created!.id, " Ask about the team "),
    ).toEqual({ ok: true, message: "Notes saved." });
    const { application } = await getApplication(
      context.userId,
      created!.id,
      testDb.db,
    );
    expect(application).toEqual({
      ...created,
      notes: "Ask about the team",
      updatedAt: expect.any(Date),
    });

    context.userId = await createTestUser(testDb.db);
    expect(await updateNotesAction(created!.id, "hijacked")).toMatchObject({
      ok: false,
    });
  });
});

describe("actions on several applications", () => {
  const add = (companyName: string, status?: "INTERVIEW") =>
    createApplication(
      context.userId,
      { companyName, jobTitle: "Engineer", status },
      testDb.db,
    );
  const stages = async () =>
    Object.fromEntries(
      (await listApplications(context.userId, {}, testDb.db)).map(
        ({ companyName, currentStatus }) => [companyName, currentStatus],
      ),
    );

  it("moves them all, and undoes the whole change at once", async () => {
    const ramp = await add("Ramp");
    const figma = await add("Figma", "INTERVIEW");
    const plaid = await add("Plaid");

    const moved = await changeStatusesAction(
      [ramp.id, figma.id, plaid.id],
      "INTERVIEW",
    );
    // Figma was already there, so there is nothing to undo for it.
    expect(moved).toEqual({
      ok: true,
      message: "Moved 2 applications to Interview.",
      eventIds: [expect.any(String), expect.any(String)],
    });
    expect(await stages()).toEqual({
      Ramp: "INTERVIEW",
      Figma: "INTERVIEW",
      Plaid: "INTERVIEW",
    });

    expect(await undoEventsAction(moved.ok ? moved.eventIds : [])).toEqual({
      ok: true,
      message: "Undone for 2 applications.",
    });
    expect(await stages()).toEqual({
      Ramp: "APPLIED",
      Figma: "INTERVIEW",
      Plaid: "APPLIED",
    });
  });

  it("keeps the history of each one right", async () => {
    const ramp = await add("Ramp", "INTERVIEW");
    const plaid = await add("Plaid");
    const history = async (id: string) =>
      (await getApplication(context.userId, id, testDb.db)).events.map(
        ({ statusBefore, statusAfter }) => [statusBefore, statusAfter],
      );
    const before = {
      ramp: await getApplication(context.userId, ramp.id, testDb.db),
      plaid: await getApplication(context.userId, plaid.id, testDb.db),
    };

    const moved = await changeStatusesAction([ramp.id, plaid.id], "REJECTED");
    expect((await history(ramp.id)).at(-1)).toEqual(["INTERVIEW", "REJECTED"]);
    expect((await history(plaid.id)).at(-1)).toEqual(["APPLIED", "REJECTED"]);

    await undoEventsAction(moved.ok ? moved.eventIds : []);
    expect((await history(ramp.id)).at(-1)).toEqual([null, null]);
    for (const [id, was] of [
      [ramp.id, before.ramp],
      [plaid.id, before.plaid],
    ] as const) {
      const { application } = await getApplication(
        context.userId,
        id,
        testDb.db,
      );
      expect(application).toMatchObject({
        currentStatus: was.application.currentStatus,
        appliedAt: was.application.appliedAt,
        lastActivityAt: was.application.lastActivityAt,
      });
    }
  });

  it("never undoes the only event an application has", async () => {
    const saved = await createApplication(
      context.userId,
      { companyName: "Ramp", jobTitle: "Engineer", status: "SAVED" },
      testDb.db,
    );
    const { events } = await getApplication(
      context.userId,
      saved.id,
      testDb.db,
    );
    expect(events).toHaveLength(1);
    expect(await undoEventsAction([events[0]!.id])).toEqual({
      ok: true,
      message: "Undone for 0 applications.",
    });
    expect(await stages()).toEqual({ Ramp: "SAVED" });
  });

  it("deletes only the ones selected", async () => {
    const ramp = await add("Ramp");
    const figma = await add("Figma");
    await add("Plaid");

    expect(await deleteApplicationsAction([ramp.id, figma.id])).toEqual({
      ok: true,
      message: "Deleted 2 applications.",
    });
    expect(await stages()).toEqual({ Plaid: "APPLIED" });
  });

  it("leaves another user's applications alone", async () => {
    const owner = context.userId;
    const ramp = await add("Ramp");
    const change = await changeApplicationStatus(
      owner,
      ramp.id,
      "OFFER",
      testDb.db,
    );

    context.userId = await createTestUser(testDb.db);
    expect(await changeStatusesAction([ramp.id], "REJECTED")).toMatchObject({
      eventIds: [],
    });
    await undoEventsAction([change!.event.id]);
    await deleteApplicationsAction([ramp.id]);

    context.userId = owner;
    expect(await stages()).toEqual({ Ramp: "OFFER" });
  });

  it("limits how many can be changed at once", async () => {
    const ids = Array.from({ length: 501 }, () => crypto.randomUUID());
    const refused = {
      ok: false,
      error: "Select up to 500 applications at a time.",
    };
    expect(await changeStatusesAction(ids, "REJECTED")).toEqual(refused);
    expect(await undoEventsAction(ids)).toEqual(refused);
    expect(await deleteApplicationsAction(ids)).toEqual(refused);
  });
});

describe("deleteApplicationAction", () => {
  it("deletes the application", async () => {
    await createApplicationAction(null, form(validForm));
    const [created] = await listApplications(context.userId, {}, testDb.db);

    expect(await deleteApplicationAction(created!.id)).toEqual({
      ok: true,
      message: "Application deleted.",
    });
    expect(await listApplications(context.userId, {}, testDb.db)).toEqual([]);
    expect(await deleteApplicationAction(created!.id)).toEqual({
      ok: false,
      error: "This application was already deleted.",
    });
  });
});

describe("changeApplicationStatusAction", () => {
  it("moves the application and reports where it went", async () => {
    await createApplicationAction(null, form(validForm));
    const [created] = await listApplications(context.userId, {}, testDb.db);

    expect(
      await changeApplicationStatusAction(created!.id, "INTERVIEW"),
    ).toEqual({
      ok: true,
      message: "Moved to Interview.",
      eventId: expect.any(String),
    });
    expect(
      await changeApplicationStatusAction(created!.id, "INTERVIEW"),
    ).toEqual({ ok: true, message: "Already in Interview." });

    const { application, events } = await getApplication(
      context.userId,
      created!.id,
      testDb.db,
    );
    expect(application.currentStatus).toBe("INTERVIEW");
    expect(events.at(-1)).toMatchObject({
      eventType: "STATUS_OVERRIDDEN",
      sourceType: "MANUAL",
    });
  });

  it("does not move another user's application", async () => {
    await createApplicationAction(null, form(validForm));
    const [mine] = await listApplications(context.userId, {}, testDb.db);

    context.userId = await createTestUser(testDb.db);
    expect(await changeApplicationStatusAction(mine!.id, "REJECTED")).toEqual({
      ok: false,
      error: "This application no longer exists.",
    });
  });
});

describe("listApplicationSummariesAction", () => {
  it("lists the user's applications in brief, most recently active first", async () => {
    const ramp = await createApplication(
      context.userId,
      { companyName: "Ramp", jobTitle: "Engineer", location: "New York, NY" },
      testDb.db,
    );
    await createApplication(
      context.userId,
      { companyName: "Figma", jobTitle: "Designer" },
      testDb.db,
    );
    await changeApplicationStatus(
      context.userId,
      ramp.id,
      "INTERVIEW",
      testDb.db,
    );
    await createApplication(
      await createTestUser(testDb.db),
      { companyName: "Stripe", jobTitle: "Engineer" },
      testDb.db,
    );

    const summaries = await listApplicationSummariesAction();

    expect(summaries).toEqual([
      {
        id: ramp.id,
        companyName: "Ramp",
        companyDomain: null,
        jobTitle: "Engineer",
        location: "New York, NY",
        currentStatus: "INTERVIEW",
      },
      expect.objectContaining({ companyName: "Figma" }),
    ]);
  });
});

describe("demo workspace limits", () => {
  it("stops a demo workspace from growing past its limit", async () => {
    context.isDemo = true;
    await testDb.db.insert(applications).values(
      Array.from({ length: DEMO_APPLICATION_LIMIT }, (_, index) =>
        newApplicationValues(
          context.userId,
          createApplicationSchema.parse({
            companyName: `Company ${index}`,
            jobTitle: "Engineer",
          }),
        ),
      ),
    );

    expect(await createApplicationAction(null, form(validForm))).toEqual({
      ok: false,
      error: `Demo workspaces hold up to ${DEMO_APPLICATION_LIMIT} applications.`,
    });
  });

  it("doesn't limit real accounts", async () => {
    await testDb.db.insert(applications).values(
      Array.from({ length: DEMO_APPLICATION_LIMIT }, (_, index) =>
        newApplicationValues(
          context.userId,
          createApplicationSchema.parse({
            companyName: `Company ${index}`,
            jobTitle: "Engineer",
          }),
        ),
      ),
    );

    expect(await createApplicationAction(null, form(validForm))).toMatchObject({
      ok: true,
    });
  });
});

describe("undoEventAction and restoreEventAction", () => {
  it("undoes a status change and brings it back", async () => {
    await createApplicationAction(null, form(validForm));
    const [created] = await listApplications(context.userId, {}, testDb.db);
    const moved = await changeApplicationStatusAction(created!.id, "OFFER");
    const eventId = moved!.ok ? moved!.eventId! : "";

    expect(await undoEventAction(eventId)).toEqual({
      ok: true,
      message: "Undone. Figma is back in Assessment.",
    });
    expect(await restoreEventAction(eventId)).toEqual({
      ok: true,
      message: "Restored. Figma is in Offer.",
    });
  });

  it("explains when an event can't be undone", async () => {
    // Applied directly: a single starting event.
    const created = await createApplication(
      context.userId,
      { companyName: "Ramp", jobTitle: "Engineer" },
      testDb.db,
    );
    const { events } = await getApplication(
      context.userId,
      created.id,
      testDb.db,
    );
    expect(events).toHaveLength(1);

    expect(await undoEventAction(events[0]!.id)).toEqual({
      ok: false,
      error: "This is the application's only event, so it can't be undone.",
    });
    expect(await undoEventAction(crypto.randomUUID())).toEqual({
      ok: false,
      error: "This event no longer exists.",
    });
  });
});
