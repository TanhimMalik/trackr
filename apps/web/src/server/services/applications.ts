import "server-only";
import {
  ACTIVE_STATUSES,
  applicationTrack,
  CARD_SIGNAL_EVENT_TYPES,
  cardSignal,
  RESPONSE_EVENT_TYPES,
  RESPONSE_STATUSES,
  STATUS_PROGRESS_RANK,
  detectSourcePlatform,
  domainFromWebsite,
  employerDomainFromJobUrl,
  normalizeCompanyName,
  normalizeJobTitle,
  type ApplicationStatus,
  type ApplicationTrack,
  type CardSignal,
  type CardSignalEventType,
} from "@trackr/domain";
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gte,
  ilike,
  inArray,
  isNull,
  ne,
  not,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias, type AnyPgColumn } from "drizzle-orm/pg-core";
import type { z } from "zod";
import { activityInputSchema } from "@/lib/applications/details-input";
import type { EmailPreview } from "@/lib/applications/timeline";
import {
  createApplicationSchema,
  selectableStatusSchema,
  updateApplicationSchema,
  type CreateApplicationInput,
  type UpdateApplicationInput,
} from "@/lib/applications/input";
import {
  EMPTY_FILTERS,
  type ApplicationFilters,
  type ApplicationSort,
} from "@/lib/applications/filters";
import { getDb } from "@/server/db/client";
import {
  applicationEvents,
  applications,
  resumeVersions,
} from "@/server/db/schema";
import type {
  Application,
  ApplicationEvent,
  Contact,
  Database,
  Interview,
} from "@/server/db/types";
import { listContacts } from "./contacts";
import { withEmailPreviews } from "./email-previews";
import { NotFoundError } from "./errors";
import { assertId } from "./ids";
import { listInterviews } from "./interviews";
import {
  eventValues,
  insertEvent,
  processApplicationEvent,
  recomputeApplicationState,
  recomputeApplicationStates,
  toStatusEvent,
  validateEventInput,
  type ApplicationEventInput,
  type ProcessedEvent,
} from "./events";

const manualDedupeKey = () => `manual:${crypto.randomUUID()}`;

/** Ids come from URLs and forms; a malformed one is simply not found. */
function assertApplicationId(applicationId: string) {
  assertId(applicationId, "Application");
}

function ownedApplication(userId: string, applicationId: string) {
  return and(
    eq(applications.id, applicationId),
    eq(applications.userId, userId),
  );
}

async function assertResumeOwnership(
  db: Database,
  userId: string,
  resumeVersionId: string | null | undefined,
) {
  if (!resumeVersionId) return;
  const [resume] = await db
    .select({ id: resumeVersions.id })
    .from(resumeVersions)
    .where(
      and(
        eq(resumeVersions.id, resumeVersionId),
        eq(resumeVersions.userId, userId),
      ),
    );
  if (!resume) throw new NotFoundError("Resume");
}

/**
 * The events that record how a manually added application reached its starting
 * status: saved, or submitted and (for later stages) moved on by the user.
 */
function initialEvents(
  status: ApplicationStatus,
  appliedAt: Date,
  now: Date,
): Omit<ApplicationEventInput, "userId" | "applicationId">[] {
  if (status === "SAVED") {
    return [
      {
        type: "JOB_SAVED",
        occurredAt: now,
        sourceType: "MANUAL",
        dedupeKey: manualDedupeKey(),
      },
    ];
  }

  const submitted = {
    type: "APPLICATION_SUBMITTED" as const,
    occurredAt: appliedAt,
    sourceType: "MANUAL" as const,
    dedupeKey: manualDedupeKey(),
  };
  if (status === "APPLIED") return [submitted];

  // Recorded strictly after the submission so replay applies it second.
  const overrideAt = new Date(Math.max(now.getTime(), appliedAt.getTime() + 1));
  return [
    submitted,
    {
      type: "STATUS_OVERRIDDEN",
      occurredAt: overrideAt,
      sourceType: "MANUAL",
      metadata: { toStatus: status },
      dedupeKey: manualDedupeKey(),
    },
  ];
}

/** Adds an application by hand, with the events that explain its status. */
/** The company's domain: the website given, else the employer's own job site. */
function companyDomainFor(
  companyWebsite: string | null | undefined,
  jobUrl: string | null | undefined,
): string | null {
  return (
    (companyWebsite ? domainFromWebsite(companyWebsite) : null) ??
    employerDomainFromJobUrl(jobUrl)
  );
}

/**
 * Row values for a new application from validated input, with derived fields
 * (normalized names, company domain, platform). Status fields are left at
 * their defaults for the event processor to set.
 */
export function newApplicationValues(
  userId: string,
  data: z.output<typeof createApplicationSchema>,
): typeof applications.$inferInsert {
  return {
    userId,
    companyName: data.companyName,
    companyNameNorm: normalizeCompanyName(data.companyName),
    companyDomain: companyDomainFor(data.companyWebsite, data.jobUrl),
    jobTitle: data.jobTitle,
    jobTitleNorm: normalizeJobTitle(data.jobTitle),
    jobUrl: data.jobUrl ?? null,
    jobDescription: data.jobDescription ?? null,
    location: data.location ?? null,
    employmentType: data.employmentType ?? null,
    salaryMin: data.salaryMin ?? null,
    salaryMax: data.salaryMax ?? null,
    salaryCurrency: data.salaryCurrency ?? null,
    source: data.source ?? null,
    sourcePlatform: data.sourcePlatform ?? detectSourcePlatform(data.jobUrl),
    resumeVersionId: data.resumeVersionId ?? null,
    notes: data.notes ?? null,
  };
}

export async function createApplication(
  userId: string,
  input: CreateApplicationInput,
  db: Database = getDb(),
): Promise<Application> {
  const data = createApplicationSchema.parse(input);
  await assertResumeOwnership(db, userId, data.resumeVersionId);

  const now = new Date();
  return db.transaction(async (tx) => {
    const [application] = await tx
      .insert(applications)
      .values({ ...newApplicationValues(userId, data), lastActivityAt: now })
      .returning();

    for (const event of initialEvents(
      data.status,
      data.appliedAt ?? now,
      now,
    )) {
      await insertEvent(
        tx,
        validateEventInput({
          ...event,
          userId,
          applicationId: application!.id,
        }),
      );
    }
    await recomputeApplicationState(tx, userId, application!.id);
    // Left blank on purpose, so it doesn't get the resume in use.
    if (data.resumeVersionId === null) {
      await tx
        .update(applications)
        .set({ resumeVersionId: null })
        .where(eq(applications.id, application!.id));
    }

    const [created] = await tx
      .select()
      .from(applications)
      .where(eq(applications.id, application!.id));
    return created!;
  });
}

/** Edits an application's details. Status and dates change only through events. */
export async function updateApplication(
  userId: string,
  applicationId: string,
  input: UpdateApplicationInput,
  db: Database = getDb(),
): Promise<Application> {
  assertApplicationId(applicationId);
  const patch = updateApplicationSchema.parse(input);
  const [existing] = await db
    .select()
    .from(applications)
    .where(ownedApplication(userId, applicationId));
  if (!existing) throw new NotFoundError("Application");

  // Check the salary range against stored values the patch leaves unchanged.
  updateApplicationSchema.parse({
    salaryMin:
      patch.salaryMin !== undefined ? patch.salaryMin : existing.salaryMin,
    salaryMax:
      patch.salaryMax !== undefined ? patch.salaryMax : existing.salaryMax,
  });
  await assertResumeOwnership(db, userId, patch.resumeVersionId);

  const { sourcePlatform, companyWebsite, ...fields } = patch;
  const values: Partial<typeof applications.$inferInsert> = { ...fields };
  if (patch.companyName !== undefined) {
    values.companyNameNorm = normalizeCompanyName(patch.companyName);
  }
  if (patch.jobTitle !== undefined) {
    values.jobTitleNorm = normalizeJobTitle(patch.jobTitle);
  }
  if (companyWebsite !== undefined) {
    // Clearing the website falls back to the employer's own job site, if any.
    values.companyDomain = companyDomainFor(
      companyWebsite,
      patch.jobUrl !== undefined ? patch.jobUrl : existing.jobUrl,
    );
  } else if (patch.jobUrl !== undefined) {
    // A new link to the employer's own site updates the domain; a job-board
    // link says nothing about the company, so the stored domain is kept.
    values.companyDomain =
      employerDomainFromJobUrl(patch.jobUrl) ?? existing.companyDomain;
  }
  // Clearing the platform falls back to detecting it from the job URL.
  if (sourcePlatform !== undefined) {
    values.sourcePlatform =
      sourcePlatform ??
      detectSourcePlatform(
        patch.jobUrl !== undefined ? patch.jobUrl : existing.jobUrl,
      );
  }
  // A fit judged a different posting no longer applies.
  if (
    patch.jobDescription !== undefined &&
    patch.jobDescription !== existing.jobDescription
  ) {
    Object.assign(values, { fitScore: null, fit: null, fitScoredAt: null });
  }

  const [updated] = await db
    .update(applications)
    .set(values)
    .where(ownedApplication(userId, applicationId))
    .returning();
  return updated!;
}

/**
 * Records a manual status change, for example from dragging a board card. A
 * change to the current status records nothing.
 */
export async function changeApplicationStatus(
  userId: string,
  applicationId: string,
  toStatus: ApplicationStatus,
  db: Database = getDb(),
): Promise<ProcessedEvent | null> {
  assertApplicationId(applicationId);
  const status = selectableStatusSchema.parse(toStatus);
  const [existing] = await db
    .select({ currentStatus: applications.currentStatus })
    .from(applications)
    .where(ownedApplication(userId, applicationId));
  if (!existing) throw new NotFoundError("Application");
  if (existing.currentStatus === status) return null;

  return processApplicationEvent(
    {
      userId,
      applicationId,
      type: "STATUS_OVERRIDDEN",
      occurredAt: new Date(),
      sourceType: "MANUAL",
      metadata: { toStatus: status },
      dedupeKey: manualDedupeKey(),
    },
    db,
  );
}

/**
 * Moves several applications in one transaction. Ones that are gone or
 * already there are skipped. Returns the events recorded, for undoing.
 */
export async function changeApplicationStatuses(
  userId: string,
  applicationIds: readonly string[],
  toStatus: ApplicationStatus,
  db: Database = getDb(),
): Promise<string[]> {
  applicationIds.forEach(assertApplicationId);
  const status = selectableStatusSchema.parse(toStatus);

  return db.transaction(async (tx) => {
    const moving = await tx
      .select({ id: applications.id })
      .from(applications)
      .where(
        and(
          eq(applications.userId, userId),
          inArray(applications.id, [...applicationIds]),
          ne(applications.currentStatus, status),
        ),
      )
      // A fixed order, so two overlapping batches can't lock each other out.
      .orderBy(applications.id)
      .for("update");
    if (moving.length === 0) return [];

    // A manual status change creates no interview or notification, so the
    // event and the state it leads to are all there is to store.
    const occurredAt = new Date();
    const recorded = await tx
      .insert(applicationEvents)
      .values(
        moving.map(({ id }) =>
          eventValues(
            validateEventInput({
              userId,
              applicationId: id,
              type: "STATUS_OVERRIDDEN",
              occurredAt,
              sourceType: "MANUAL",
              metadata: { toStatus: status },
              dedupeKey: manualDedupeKey(),
            }),
          ),
        ),
      )
      .returning({ id: applicationEvents.id });
    await recomputeApplicationStates(
      tx,
      userId,
      moving.map(({ id }) => id),
    );
    return recorded.map(({ id }) => id);
  });
}

export type ResumeChange = {
  applicationId: string;
  resumeVersionId: string | null;
};

/**
 * Records which resume each application was sent with. Returns what they had
 * before, which undoes the change when passed back in.
 */
export async function setApplicationResumes(
  userId: string,
  changes: readonly ResumeChange[],
  db: Database = getDb(),
): Promise<ResumeChange[]> {
  return db.transaction(async (tx) => {
    const previous = await tx
      .select({
        applicationId: applications.id,
        resumeVersionId: applications.resumeVersionId,
      })
      .from(applications)
      .where(
        and(
          eq(applications.userId, userId),
          inArray(
            applications.id,
            changes.map(({ applicationId }) => applicationId),
          ),
        ),
      )
      .for("update");
    const byResume = Map.groupBy(
      changes,
      ({ resumeVersionId }) => resumeVersionId,
    );
    for (const [resumeVersionId, group] of byResume) {
      await assertResumeOwnership(tx, userId, resumeVersionId);
      await tx
        .update(applications)
        .set({ resumeVersionId })
        .where(
          and(
            eq(applications.userId, userId),
            inArray(
              applications.id,
              group.map(({ applicationId }) => applicationId),
            ),
          ),
        );
    }
    return previous;
  });
}

/** Deletes an application and, through cascades, its history. */
export async function deleteApplication(
  userId: string,
  applicationId: string,
  db: Database = getDb(),
): Promise<void> {
  assertApplicationId(applicationId);
  const deleted = await db
    .delete(applications)
    .where(ownedApplication(userId, applicationId))
    .returning({ id: applications.id });
  if (deleted.length === 0) throw new NotFoundError("Application");
}

/** Deletes several applications with their history. Returns how many. */
export async function deleteApplications(
  userId: string,
  applicationIds: readonly string[],
  db: Database = getDb(),
): Promise<number> {
  applicationIds.forEach(assertApplicationId);
  const deleted = await db
    .delete(applications)
    .where(
      and(
        eq(applications.userId, userId),
        inArray(applications.id, [...applicationIds]),
      ),
    )
    .returning({ id: applications.id });
  return deleted.length;
}

/** Deletes every application the user has, with their history. Returns how many. */
export async function deleteAllApplications(
  userId: string,
  db: Database = getDb(),
): Promise<number> {
  const deleted = await db
    .delete(applications)
    .where(eq(applications.userId, userId))
    .returning({ id: applications.id });
  return deleted.length;
}

export type ApplicationWithEvents = {
  application: Application;
  /** In the order they happened, each with its email when it came from one. */
  events: (ApplicationEvent & { email: EmailPreview | null })[];
  /** The resume submitted with the application, if recorded. */
  resume: { id: string; name: string } | null;
  contacts: Contact[];
  /** Dated ones in order, undated ones last. */
  interviews: Interview[];
};

export async function getApplication(
  userId: string,
  applicationId: string,
  db: Database = getDb(),
): Promise<ApplicationWithEvents> {
  assertApplicationId(applicationId);
  const [application] = await db
    .select()
    .from(applications)
    .where(ownedApplication(userId, applicationId));
  if (!application) throw new NotFoundError("Application");

  const [events, resumes, applicationContacts, applicationInterviews] =
    await Promise.all([
      db
        .select()
        .from(applicationEvents)
        .where(
          and(
            eq(applicationEvents.applicationId, applicationId),
            eq(applicationEvents.userId, userId),
          ),
        )
        .orderBy(
          asc(applicationEvents.eventTimestamp),
          asc(applicationEvents.createdAt),
        ),
      application.resumeVersionId
        ? db
            .select({ id: resumeVersions.id, name: resumeVersions.name })
            .from(resumeVersions)
            .where(
              and(
                eq(resumeVersions.id, application.resumeVersionId),
                eq(resumeVersions.userId, userId),
              ),
            )
        : Promise.resolve([]),
      listContacts(userId, applicationId, db),
      listInterviews(userId, applicationId, db),
    ]);

  return {
    application,
    events: await withEmailPreviews(userId, events, db),
    resume: resumes[0] ?? null,
    contacts: applicationContacts,
    interviews: applicationInterviews,
  };
}

/**
 * Records something that happened, logged by hand ("Sent a follow-up",
 * "Scheduled an interview"). It goes through the event processor like any
 * other event, so it updates the status and can be undone.
 */
export async function logActivity(
  userId: string,
  applicationId: string,
  /** Validated here with `activityInputSchema`. */
  input: unknown,
  db: Database = getDb(),
): Promise<ProcessedEvent> {
  assertApplicationId(applicationId);
  const data = activityInputSchema.parse(input);

  const metadata =
    data.type === "INTERVIEW_SCHEDULED" || data.type === "INTERVIEW_REQUESTED"
      ? {
          interviewKind: data.interviewKind ?? undefined,
          scheduledAt:
            data.type === "INTERVIEW_SCHEDULED"
              ? data.scheduledAt?.toISOString()
              : undefined,
        }
      : data.type === "NEXT_ROUND"
        ? { isFinalRound: data.isFinalRound }
        : data.type === "ASSESSMENT_RECEIVED" && data.due
          ? { due: data.due, dueEdited: true }
          : {};

  return processApplicationEvent(
    {
      userId,
      applicationId,
      type: data.type,
      occurredAt: data.occurredAt,
      sourceType: "MANUAL",
      metadata,
      dedupeKey: manualDedupeKey(),
    },
    db,
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Escapes LIKE wildcards so a search for "100%" matches literally. */
const likePattern = (query: string) =>
  `%${query.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;

/** Whether the company has responded: the same definition the analytics use. */
const progressRank = (status: SQL | AnyPgColumn) =>
  sql`(case ${status} ${sql.join(
    Object.entries(STATUS_PROGRESS_RANK).map(
      ([name, rank]) => sql`when ${name} then ${sql.raw(String(rank))}`,
    ),
    sql` `,
  )} end)`;

const laterEvent = alias(applicationEvents, "later_event");

// A later manual move back a stage (or reopening) takes a manual move back,
// matching the analytics in the domain package.
const takenBack = exists(
  sql`(select 1 from ${applicationEvents} ${laterEvent} where ${and(
    eq(laterEvent.applicationId, applicationEvents.applicationId),
    isNull(laterEvent.revertedAt),
    eq(laterEvent.eventType, "STATUS_OVERRIDDEN"),
    or(
      sql`${laterEvent.eventTimestamp} > ${applicationEvents.eventTimestamp}`,
      and(
        eq(laterEvent.eventTimestamp, applicationEvents.eventTimestamp),
        sql`${laterEvent.createdAt} > ${applicationEvents.createdAt}`,
      ),
    ),
    sql`${progressRank(laterEvent.statusAfter)} is not null`,
    or(
      sql`${progressRank(applicationEvents.statusAfter)} is null`,
      sql`${progressRank(laterEvent.statusAfter)} < ${progressRank(applicationEvents.statusAfter)}`,
    ),
  )})`,
);

const hasResponded = exists(
  sql`(select 1 from ${applicationEvents} where ${and(
    eq(applicationEvents.applicationId, applications.id),
    isNull(applicationEvents.revertedAt),
    or(
      inArray(applicationEvents.eventType, RESPONSE_EVENT_TYPES),
      and(
        eq(applicationEvents.eventType, "STATUS_OVERRIDDEN"),
        inArray(applicationEvents.statusAfter, RESPONSE_STATUSES),
        not(takenBack),
      ),
    ),
  )})`,
);

// Active stages first, most advanced at the top, then closed applications.
const STATUS_ORDER = sql`case ${applications.currentStatus}
  when 'OFFER' then 0 when 'FINAL_ROUND' then 1 when 'INTERVIEW' then 2
  when 'RECRUITER_SCREEN' then 3 when 'ASSESSMENT' then 4 when 'APPLIED' then 5
  when 'SAVED' then 6 when 'UNKNOWN' then 7 when 'WITHDRAWN' then 8
  else 9 end`;

const ORDER_BY: Record<ApplicationSort, SQL[]> = {
  updated: [desc(applications.lastActivityAt)],
  newest: [sql`${applications.appliedAt} desc nulls last`],
  oldest: [sql`${applications.appliedAt} asc nulls last`],
  company: [asc(applications.companyNameNorm), asc(applications.jobTitleNorm)],
  status: [STATUS_ORDER, desc(applications.lastActivityAt)],
  fit: [
    sql`${applications.fitScore} desc nulls last`,
    desc(applications.lastActivityAt),
  ],
};

/** The user's applications matching the filters, in the requested order. */
export async function listApplications(
  userId: string,
  filters: Partial<ApplicationFilters> = {},
  db: Database = getDb(),
  now: Date = new Date(),
): Promise<Application[]> {
  const { query, statuses, sources, appliedWithin, response, sort } = {
    ...EMPTY_FILTERS,
    ...filters,
  };

  const conditions: (SQL | undefined)[] = [eq(applications.userId, userId)];
  if (query) {
    const pattern = likePattern(query);
    conditions.push(
      or(
        ilike(applications.companyName, pattern),
        ilike(applications.jobTitle, pattern),
        ilike(applications.location, pattern),
      ),
    );
  }
  if (statuses.length) {
    conditions.push(inArray(applications.currentStatus, statuses));
  }
  if (sources.length) conditions.push(inArray(applications.source, sources));
  if (appliedWithin) {
    const cutoff = new Date(now.getTime() - Number(appliedWithin) * DAY_MS);
    conditions.push(gte(applications.appliedAt, cutoff));
  }
  if (response === "responded") conditions.push(hasResponded);
  if (response === "waiting") conditions.push(sql`not ${hasResponded}`);

  return db
    .select()
    .from(applications)
    .where(and(...conditions))
    .orderBy(...ORDER_BY[sort], desc(applications.createdAt));
}

/** How many applications the user has in total, ignoring any filters. */
export type ApplicationSummary = Pick<
  Application,
  | "id"
  | "companyName"
  | "companyDomain"
  | "jobTitle"
  | "location"
  | "currentStatus"
>;

/** Every application in brief, most recently active first, for search. */
export async function listApplicationSummaries(
  userId: string,
  limit = 1000,
  db: Database = getDb(),
): Promise<ApplicationSummary[]> {
  return db
    .select({
      id: applications.id,
      companyName: applications.companyName,
      companyDomain: applications.companyDomain,
      jobTitle: applications.jobTitle,
      location: applications.location,
      currentStatus: applications.currentStatus,
    })
    .from(applications)
    .where(eq(applications.userId, userId))
    .orderBy(desc(applications.lastActivityAt), desc(applications.createdAt))
    .limit(limit);
}

export async function countApplications(
  userId: string,
  db: Database = getDb(),
): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(applications)
    .where(eq(applications.userId, userId));
  return row?.total ?? 0;
}

export type BoardApplication = Application & {
  /** The one-line summary shown on the card. */
  signal: CardSignal | null;
};

/**
 * Applications for the board: the filtered list, each with its card summary
 * (the latest informative event, how it was captured, or where it was found).
 */
export async function listBoardApplications(
  userId: string,
  filters: Partial<ApplicationFilters> = {},
  db: Database = getDb(),
  now: Date = new Date(),
): Promise<BoardApplication[]> {
  const rows = await listApplications(userId, filters, db, now);
  if (rows.length === 0) return [];

  const activeEvents = and(
    eq(applicationEvents.userId, userId),
    inArray(
      applicationEvents.applicationId,
      rows.map((row) => row.id),
    ),
    isNull(applicationEvents.revertedAt),
  );

  const [latestSignals, origins] = await Promise.all([
    db
      .selectDistinctOn([applicationEvents.applicationId], {
        applicationId: applicationEvents.applicationId,
        type: applicationEvents.eventType,
        metadata: applicationEvents.metadata,
      })
      .from(applicationEvents)
      .where(
        and(
          activeEvents,
          inArray(applicationEvents.eventType, CARD_SIGNAL_EVENT_TYPES),
        ),
      )
      .orderBy(
        applicationEvents.applicationId,
        desc(applicationEvents.eventTimestamp),
        desc(applicationEvents.createdAt),
      ),
    db
      .selectDistinctOn([applicationEvents.applicationId], {
        applicationId: applicationEvents.applicationId,
        sourceType: applicationEvents.sourceType,
      })
      .from(applicationEvents)
      .where(activeEvents)
      .orderBy(
        applicationEvents.applicationId,
        asc(applicationEvents.eventTimestamp),
        asc(applicationEvents.createdAt),
      ),
  ]);

  const latestById = new Map(
    latestSignals.map((row) => [row.applicationId, row]),
  );
  const originById = new Map(origins.map((row) => [row.applicationId, row]));

  return rows.map((row) => {
    const latest = latestById.get(row.id);
    return {
      ...row,
      signal: cardSignal({
        latestSignalEvent: latest
          ? {
              type: latest.type as CardSignalEventType,
              metadata: { isFinalRound: latest.metadata.isFinalRound === true },
            }
          : null,
        originEvent: originById.get(row.id) ?? null,
        source: row.source,
      }),
    };
  });
}

export type TrackedApplication = Application & { track: ApplicationTrack };

/** Adds each application's history as a line through time. */
export async function withTracks(
  userId: string,
  rows: Application[],
  { now = new Date() }: { now?: Date } = {},
  db: Database = getDb(),
): Promise<TrackedApplication[]> {
  if (rows.length === 0) return [];
  const events = await db
    .select()
    .from(applicationEvents)
    .where(
      and(
        eq(applicationEvents.userId, userId),
        inArray(
          applicationEvents.applicationId,
          rows.map((row) => row.id),
        ),
        isNull(applicationEvents.revertedAt),
      ),
    );
  const eventsById = Map.groupBy(events, (event) => event.applicationId);
  return rows.map((row) => ({
    ...row,
    track: applicationTrack(
      (eventsById.get(row.id) ?? []).map(toStatusEvent),
      now,
    ),
  }));
}

/**
 * Applications still in play, furthest along first, with their history as a
 * line. `total` also counts the ones past the limit.
 */
export async function listActiveApplications(
  userId: string,
  { limit, now = new Date() }: { limit: number; now?: Date },
  db: Database = getDb(),
): Promise<{ applications: TrackedApplication[]; total: number }> {
  const active = await listApplications(
    userId,
    { statuses: [...ACTIVE_STATUSES], sort: "status" },
    db,
    now,
  );
  return {
    applications: await withTracks(userId, active.slice(0, limit), { now }, db),
    total: active.length,
  };
}
