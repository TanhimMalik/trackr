import "server-only";
import {
  applicationEventTypeSchema,
  applicationStatusSchema,
  classificationMethodSchema,
  deriveApplicationState,
  eventSourceTypeSchema,
  parseEventMetadata,
  type ApplicationStatus,
  type StatusEvent,
} from "@trackr/domain";
import { and, asc, count, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import {
  applicationEvents,
  applications,
  resumeVersions,
} from "@/server/db/schema";
import type { ApplicationEvent, Database } from "@/server/db/types";
import { LastEventError, NotFoundError } from "./errors";
import { assertId } from "./ids";
import { removeInterviewsForEvent, syncInterviewForEvent } from "./interviews";
import {
  removeNotificationsForEvent,
  syncNotificationForEvent,
} from "./notifications";

const eventInputSchema = z.object({
  userId: z.uuid(),
  applicationId: z.uuid(),
  type: applicationEventTypeSchema,
  occurredAt: z.date().refine((date) => !Number.isNaN(date.getTime())),
  sourceType: eventSourceTypeSchema,
  sourceReference: z.string().max(500).nullish(),
  classificationMethod: classificationMethodSchema.nullish(),
  confidence: z.number().min(0).max(1).nullish(),
  metadata: z.unknown().optional(),
  /** Identifies the real-world occurrence, e.g. "email:<messageId>", so it is only recorded once. */
  dedupeKey: z.string().min(1).max(500),
});

export type ApplicationEventInput = z.input<typeof eventInputSchema>;

export type ProcessedEvent = {
  event: ApplicationEvent;
  /** True when an event with the same dedupe key already existed; nothing changed. */
  deduplicated: boolean;
  previousStatus: ApplicationStatus;
  status: ApplicationStatus;
};

/**
 * The single entry point for anything that can change an application's
 * status. In one transaction it locks the application, records the event
 * (ignoring repeats of the same dedupe key) and re-derives the status.
 */
export async function processApplicationEvent(
  input: ApplicationEventInput,
  db: Database = getDb(),
): Promise<ProcessedEvent> {
  const event = validateEventInput(input);

  return db.transaction(async (tx) => {
    const [application] = await tx
      .select({
        currentStatus: applications.currentStatus,
        companyName: applications.companyName,
        jobTitle: applications.jobTitle,
      })
      .from(applications)
      .where(
        and(
          eq(applications.id, event.applicationId),
          eq(applications.userId, event.userId),
        ),
      )
      .for("update");
    if (!application) throw new NotFoundError("Application");

    const { row, deduplicated } = await insertEvent(tx, event);
    if (deduplicated) {
      return {
        event: row,
        deduplicated,
        previousStatus: application.currentStatus,
        status: application.currentStatus,
      };
    }

    const status = await recomputeApplicationState(
      tx,
      event.userId,
      event.applicationId,
    );
    const [stored] = await tx
      .select()
      .from(applicationEvents)
      .where(eq(applicationEvents.id, row.id));
    await syncInterviewForEvent(tx, stored!);
    await syncNotificationForEvent(tx, stored!, application);

    return {
      event: stored!,
      deduplicated,
      previousStatus: application.currentStatus,
      status,
    };
  });
}

type ValidatedEvent = z.output<typeof eventInputSchema> & {
  metadata: Record<string, unknown>;
};

/** A validated event as its table stores it. */
export const eventValues = (event: ValidatedEvent) => ({
  applicationId: event.applicationId,
  userId: event.userId,
  eventType: event.type,
  eventTimestamp: event.occurredAt,
  sourceType: event.sourceType,
  sourceReference: event.sourceReference ?? null,
  classificationMethod: event.classificationMethod ?? null,
  confidence: event.confidence ?? null,
  metadata: event.metadata,
  dedupeKey: event.dedupeKey,
});

/**
 * Inserts an event unless one with the same dedupe key exists for the user.
 * Must run inside a transaction that also recomputes the application's state.
 */
export async function insertEvent(
  tx: Database,
  event: ValidatedEvent,
): Promise<{ row: ApplicationEvent; deduplicated: boolean }> {
  const [inserted] = await tx
    .insert(applicationEvents)
    .values(eventValues(event))
    .onConflictDoNothing({
      target: [applicationEvents.userId, applicationEvents.dedupeKey],
    })
    .returning();

  if (inserted) return { row: inserted, deduplicated: false };

  const [existing] = await tx
    .select()
    .from(applicationEvents)
    .where(
      and(
        eq(applicationEvents.userId, event.userId),
        eq(applicationEvents.dedupeKey, event.dedupeKey),
      ),
    );
  return { row: existing!, deduplicated: true };
}

/** Validates an event's input and metadata without writing anything. */
export function validateEventInput(
  input: ApplicationEventInput,
): ValidatedEvent {
  const parsed = eventInputSchema.parse(input);
  return {
    ...parsed,
    metadata: parseEventMetadata(parsed.type, parsed.metadata),
  };
}

/** A stored event as the status rules read it. */
export function toStatusEvent(
  row: Pick<
    ApplicationEvent,
    "id" | "eventType" | "eventTimestamp" | "createdAt" | "sourceType"
  > & { metadata: Record<string, unknown>; revertedAt?: Date | null },
): StatusEvent {
  const toStatus = applicationStatusSchema.safeParse(row.metadata.toStatus);
  return {
    id: row.id,
    type: row.eventType,
    occurredAt: row.eventTimestamp,
    recordedAt: row.createdAt,
    sourceType: row.sourceType,
    metadata: {
      isFinalRound: row.metadata.isFinalRound === true,
      toStatus: toStatus.success ? toStatus.data : undefined,
    },
    revertedAt: row.revertedAt,
  };
}

/**
 * Replays the application's events and stores the derived status, dates and
 * per-event transitions. Returns the resulting status.
 */
export async function recomputeApplicationState(
  tx: Database,
  userId: string,
  applicationId: string,
): Promise<ApplicationStatus> {
  const [state] = await recomputeApplicationStates(tx, userId, [applicationId]);
  return state!.status;
}

/** The same for several applications, in as many queries as for one. */
export async function recomputeApplicationStates(
  tx: Database,
  userId: string,
  applicationIds: readonly string[],
): Promise<{ id: string; status: ApplicationStatus }[]> {
  const rows = await tx
    .select()
    .from(applicationEvents)
    .where(
      and(
        inArray(applicationEvents.applicationId, [...applicationIds]),
        eq(applicationEvents.userId, userId),
      ),
    )
    .orderBy(asc(applicationEvents.eventTimestamp));
  const rowsByApplication = Map.groupBy(rows, (row) => row.applicationId);

  const states = applicationIds.map((id) => ({
    id,
    ...deriveApplicationState(
      (rowsByApplication.get(id) ?? []).map(toStatusEvent),
    ),
  }));
  const derivedStates = JSON.stringify(
    states.map(({ id, status, appliedAt, lastActivityAt }) => ({
      id,
      status,
      applied_at: appliedAt,
      last_activity_at: lastActivityAt,
    })),
  );
  // Known to be sent for the first time: it went with the resume in use then.
  // Not sent after all: it went with none.
  const resume = sql`case
    when ${applications.appliedAt} is null then coalesce(${applications.resumeVersionId}, (
      select ${resumeVersions.id} from ${resumeVersions}
      where ${resumeVersions.userId} = ${userId}
        and ${resumeVersions.inUseSince} <= derived.applied_at
    ))
    when derived.applied_at is not null then ${applications.resumeVersionId}
  end`;
  await tx
    .update(applications)
    .set({
      currentStatus: sql`derived.status`,
      appliedAt: sql`derived.applied_at`,
      resumeVersionId: resume,
      lastActivityAt: sql`coalesce(derived.last_activity_at, ${applications.lastActivityAt})`,
    })
    .from(
      sql`jsonb_to_recordset(${derivedStates}::jsonb) as derived(id uuid, status application_status, applied_at timestamptz, last_activity_at timestamptz)`,
    )
    .where(
      and(
        eq(applications.id, sql`derived.id`),
        eq(applications.userId, userId),
      ),
    );

  // Store each event's before/after status; reverted events have none.
  const transitions = new Map(
    states.flatMap((state) => state.transitions).map((t) => [t.eventId, t]),
  );
  const changed = rows
    .map((row) => ({
      row,
      before: transitions.get(row.id)?.before ?? null,
      after: transitions.get(row.id)?.after ?? null,
    }))
    .filter(
      ({ row, before, after }) =>
        row.statusBefore !== before || row.statusAfter !== after,
    );
  if (changed.length > 0) {
    const derivedTransitions = JSON.stringify(
      changed.map(({ row, before, after }) => ({ id: row.id, before, after })),
    );
    await tx
      .update(applicationEvents)
      .set({
        statusBefore: sql`derived.before`,
        statusAfter: sql`derived.after`,
      })
      .from(
        sql`jsonb_to_recordset(${derivedTransitions}::jsonb) as derived(id uuid, before application_status, after application_status)`,
      )
      .where(eq(applicationEvents.id, sql`derived.id`));
  }

  return states.map(({ id, status }) => ({ id, status }));
}

export type EventChange = {
  event: ApplicationEvent;
  companyName: string;
  previousStatus: ApplicationStatus;
  status: ApplicationStatus;
};

/**
 * Marks an event as undone or brings it back, then re-derives the
 * application's status from the events that remain. Repeating either is
 * harmless. An application always keeps at least one active event.
 */
async function setEventReverted(
  userId: string,
  eventId: string,
  reverted: boolean,
  db: Database,
): Promise<EventChange> {
  assertId(eventId, "Event");

  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({
        applicationId: applicationEvents.applicationId,
        revertedAt: applicationEvents.revertedAt,
      })
      .from(applicationEvents)
      .where(
        and(
          eq(applicationEvents.id, eventId),
          eq(applicationEvents.userId, userId),
        ),
      );
    if (!target) throw new NotFoundError("Event");

    // Serialize with any other change to the same application.
    const [application] = await tx
      .select({
        companyName: applications.companyName,
        jobTitle: applications.jobTitle,
        currentStatus: applications.currentStatus,
      })
      .from(applications)
      .where(
        and(
          eq(applications.id, target.applicationId),
          eq(applications.userId, userId),
        ),
      )
      .for("update");
    if (!application) throw new NotFoundError("Event");

    const alreadyDone = reverted
      ? target.revertedAt !== null
      : target.revertedAt === null;
    if (!alreadyDone) {
      if (reverted) {
        const [others] = await tx
          .select({ active: count() })
          .from(applicationEvents)
          .where(
            and(
              eq(applicationEvents.applicationId, target.applicationId),
              isNull(applicationEvents.revertedAt),
              ne(applicationEvents.id, eventId),
            ),
          );
        if ((others?.active ?? 0) === 0) throw new LastEventError();
      }
      await tx
        .update(applicationEvents)
        .set({ revertedAt: reverted ? new Date() : null })
        .where(eq(applicationEvents.id, eventId));
    }

    const status = await recomputeApplicationState(
      tx,
      userId,
      target.applicationId,
    );
    const [event] = await tx
      .select()
      .from(applicationEvents)
      .where(eq(applicationEvents.id, eventId));
    // What the event created goes and comes back with it.
    if (reverted) {
      await removeInterviewsForEvent(tx, eventId);
      await removeNotificationsForEvent(tx, eventId);
    } else {
      await syncInterviewForEvent(tx, event!);
      await syncNotificationForEvent(tx, event!, application);
    }

    return {
      event: event!,
      companyName: application.companyName,
      previousStatus: application.currentStatus,
      status,
    };
  });
}

/** Undoes an event: it stays in the timeline, struck through, and stops counting. */
export function revertEvent(
  userId: string,
  eventId: string,
  db: Database = getDb(),
): Promise<EventChange> {
  return setEventReverted(userId, eventId, true, db);
}

/**
 * Undoes status changes the user made to several applications at once. One
 * that is all its application has left is skipped. Returns how many were undone.
 */
export async function revertStatusChanges(
  userId: string,
  eventIds: readonly string[],
  db: Database = getDb(),
): Promise<number> {
  eventIds.forEach((id) => assertId(id, "Event"));

  return db.transaction(async (tx) => {
    const locked = await tx
      .select({ id: applications.id })
      .from(applications)
      .where(
        and(
          eq(applications.userId, userId),
          inArray(
            applications.id,
            tx
              .select({ id: applicationEvents.applicationId })
              .from(applicationEvents)
              .where(inArray(applicationEvents.id, [...eventIds])),
          ),
        ),
      )
      // A fixed order, so two overlapping batches can't lock each other out.
      .orderBy(applications.id)
      .for("update");
    if (locked.length === 0) return 0;

    const active = await tx
      .select({
        id: applicationEvents.id,
        applicationId: applicationEvents.applicationId,
        type: applicationEvents.eventType,
      })
      .from(applicationEvents)
      .where(
        and(
          inArray(
            applicationEvents.applicationId,
            locked.map(({ id }) => id),
          ),
          isNull(applicationEvents.revertedAt),
        ),
      );
    const selected = new Set(eventIds);
    const keepsAnEvent = new Set(
      active.filter(({ id }) => !selected.has(id)).map((e) => e.applicationId),
    );
    const undone = active.filter(
      ({ id, applicationId, type }) =>
        selected.has(id) &&
        type === "STATUS_OVERRIDDEN" &&
        keepsAnEvent.has(applicationId),
    );
    if (undone.length === 0) return 0;

    await tx
      .update(applicationEvents)
      .set({ revertedAt: new Date() })
      .where(
        inArray(
          applicationEvents.id,
          undone.map(({ id }) => id),
        ),
      );
    const changed = [...new Set(undone.map((e) => e.applicationId))];
    await recomputeApplicationStates(tx, userId, changed);
    return changed.length;
  });
}

/** Brings back an event that was undone. */
export function restoreEvent(
  userId: string,
  eventId: string,
  db: Database = getDb(),
): Promise<EventChange> {
  return setEventReverted(userId, eventId, false, db);
}
