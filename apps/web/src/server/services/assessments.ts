import "server-only";
import {
  applicationStatusSchema,
  assessmentIsCurrent,
  dueFrom,
  dueMoment,
  dueSchema,
  normalizeCompanyName,
  openAssessment,
  type AssessmentEvent,
  type Due,
  type OpenAssessment,
} from "@trackr/domain";
import { and, asc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import {
  applicationEvents,
  applications,
  emails,
  reviewItems,
} from "@/server/db/schema";
import type { ApplicationEvent, Database } from "@/server/db/types";
import { NotFoundError } from "./errors";
import { processApplicationEvent } from "./events";
import { assertId } from "./ids";

export type WaitingAssessment = OpenAssessment & {
  applicationId: string;
  companyName: string;
  companyDomain: string | null;
  jobTitle: string;
  /** Names the email it came from, the same before and after Review. */
  sourceKey: string;
};

/** A deadline read from an email that still waits in Review. */
export type AssessmentInReview = {
  id: string;
  companyName: string;
  companyDomain: string | null;
  due: Due;
  sourceKey: string;
};

const toAssessmentEvent = (
  row: Pick<
    ApplicationEvent,
    "id" | "eventType" | "eventTimestamp" | "metadata"
  >,
): AssessmentEvent => ({
  id: row.id,
  type: row.eventType,
  occurredAt: row.eventTimestamp,
  due: dueFrom(row.metadata),
  dueEdited: row.metadata.dueEdited === true,
  toStatus: applicationStatusSchema.safeParse(row.metadata.toStatus).data,
});

const byDue = (a: { due: Due | null }, b: { due: Due | null }) =>
  (a.due ? dueMoment(a.due).getTime() : Infinity) -
    (b.due ? dueMoment(b.due).getTime() : Infinity) || 0;

/**
 * Assessments waiting to be done, soonest due first and undated ones last,
 * and the deadlines in emails nobody has reviewed yet.
 */
export async function listAssessments(
  userId: string,
  { now = new Date() }: { now?: Date } = {},
  db: Database = getDb(),
): Promise<{ waiting: WaitingAssessment[]; inReview: AssessmentInReview[] }> {
  const proposals = await db
    .select({
      id: reviewItems.id,
      sourceKey: reviewItems.dedupeKey,
      candidateId: reviewItems.candidateApplicationId,
      proposedEvent: reviewItems.proposedEvent,
      receivedAt: emails.receivedAt,
      companyName: emails.companyName,
      senderName: emails.senderName,
      extracted: emails.extractedJson,
    })
    .from(reviewItems)
    .innerJoin(emails, eq(emails.id, reviewItems.emailId))
    .where(
      and(
        eq(reviewItems.userId, userId),
        eq(reviewItems.state, "OPEN"),
        sql`${reviewItems.proposedEvent}->>'type' = 'ASSESSMENT_RECEIVED'`,
      ),
    )
    .orderBy(asc(emails.receivedAt));
  const candidateIds = proposals.flatMap(({ candidateId }) =>
    candidateId ? [candidateId] : [],
  );

  const rows = await db
    .select({
      event: applicationEvents,
      applicationId: applications.id,
      companyName: applications.companyName,
      companyDomain: applications.companyDomain,
      jobTitle: applications.jobTitle,
    })
    .from(applicationEvents)
    .innerJoin(
      applications,
      eq(applications.id, applicationEvents.applicationId),
    )
    .where(
      and(
        eq(applicationEvents.userId, userId),
        isNull(applicationEvents.revertedAt),
        or(
          inArray(applicationEvents.applicationId, candidateIds),
          inArray(
            applicationEvents.applicationId,
            db
              .select({ id: applicationEvents.applicationId })
              .from(applicationEvents)
              .where(
                and(
                  eq(applicationEvents.userId, userId),
                  eq(applicationEvents.eventType, "ASSESSMENT_RECEIVED"),
                  isNull(applicationEvents.revertedAt),
                ),
              ),
          ),
        ),
      ),
    )
    .orderBy(
      asc(applicationEvents.eventTimestamp),
      asc(applicationEvents.createdAt),
    );
  const byApplication = Map.groupBy(rows, (row) => row.applicationId);

  const waiting = [...byApplication.values()].flatMap(
    (history): WaitingAssessment[] => {
      const open = openAssessment(
        history.map(({ event }) => toAssessmentEvent(event)),
      );
      if (!open || !assessmentIsCurrent(open, now)) return [];
      const { applicationId, companyName, companyDomain, jobTitle } =
        history[0]!;
      const source = history.find(({ event }) => event.id === open.eventId)!;
      return [
        {
          ...open,
          applicationId,
          companyName,
          companyDomain,
          jobTitle,
          sourceKey: source.event.dedupeKey,
        },
      ];
    },
  );

  // Several emails can be about one assessment, so they are read together,
  // with what is already known about the application they may belong to.
  const groups = Map.groupBy(
    proposals,
    ({ id, candidateId, companyName }) =>
      candidateId ?? (companyName ? normalizeCompanyName(companyName) : id),
  );
  const inReview = [...groups].flatMap(([key, items]): AssessmentInReview[] => {
    if (waiting.some(({ applicationId }) => applicationId === key)) return [];
    const known = (byApplication.get(key) ?? []).map(({ event }) =>
      toAssessmentEvent(event),
    );
    const asked = items.map(
      ({ id, proposedEvent, receivedAt }): AssessmentEvent => ({
        id,
        type: "ASSESSMENT_RECEIVED",
        occurredAt: receivedAt,
        due: dueFrom(
          (proposedEvent?.metadata ?? {}) as Record<string, unknown>,
        ),
      }),
    );
    const open = openAssessment(
      [...known, ...asked].sort((a, b) => +a.occurredAt - +b.occurredAt),
    );
    const item = items.find(({ id }) => id === open?.eventId);
    if (!item || !open?.due || !assessmentIsCurrent(open, now)) return [];
    const domain = item.extracted?.companyDomain;
    return [
      {
        id: item.id,
        companyName: item.companyName ?? item.senderName ?? "An employer",
        companyDomain: typeof domain === "string" ? domain : null,
        due: open.due,
        sourceKey: item.sourceKey,
      },
    ];
  });

  return { waiting: waiting.sort(byDue), inReview: inReview.sort(byDue) };
}

/** Records that the person finished an application's assessment just now. */
export async function completeAssessment(
  userId: string,
  applicationId: string,
  db: Database = getDb(),
): Promise<{ eventId: string }> {
  assertId(applicationId, "Application");
  const { event } = await processApplicationEvent(
    {
      userId,
      applicationId,
      type: "ASSESSMENT_COMPLETED",
      occurredAt: new Date(),
      sourceType: "MANUAL",
      dedupeKey: `manual:${crypto.randomUUID()}`,
    },
    db,
  );
  return { eventId: event.id };
}

/** Sets or clears when an assessment is due. Emails no longer change it. */
export async function setAssessmentDue(
  userId: string,
  eventId: string,
  /** Validated here with `dueSchema`. */
  input: unknown,
  db: Database = getDb(),
): Promise<void> {
  assertId(eventId, "Assessment");
  const change = { due: dueSchema.nullable().parse(input), dueEdited: true };
  const updated = await db
    .update(applicationEvents)
    .set({
      metadata: sql`${applicationEvents.metadata} || ${JSON.stringify(change)}::jsonb`,
    })
    .where(
      and(
        eq(applicationEvents.id, eventId),
        eq(applicationEvents.userId, userId),
        eq(applicationEvents.eventType, "ASSESSMENT_RECEIVED"),
      ),
    )
    .returning({ id: applicationEvents.id });
  if (updated.length === 0) throw new NotFoundError("Assessment");
}
