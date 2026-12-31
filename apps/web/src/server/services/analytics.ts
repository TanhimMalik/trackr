import "server-only";
import {
  FUNNEL_PERIODS,
  funnelForPeriod,
  summarizeProgress,
  type ApplicationProgress,
  type Funnel,
  type FunnelPeriod,
  type ProgressEvent,
} from "@trackr/domain";
import { and, asc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { applicationEvents, applications } from "@/server/db/schema";
import type { Database } from "@/server/db/types";

/** How far each of the user's applications got, from its active events. */
export async function loadApplicationProgress(
  userId: string,
  db: Database = getDb(),
): Promise<(ApplicationProgress & { resumeVersionId: string | null })[]> {
  const [rows, events] = await Promise.all([
    db
      .select({
        id: applications.id,
        appliedAt: applications.appliedAt,
        currentStatus: applications.currentStatus,
        resumeVersionId: applications.resumeVersionId,
      })
      .from(applications)
      .where(eq(applications.userId, userId)),
    db
      .select({
        applicationId: applicationEvents.applicationId,
        type: applicationEvents.eventType,
        occurredAt: applicationEvents.eventTimestamp,
        statusAfter: applicationEvents.statusAfter,
      })
      .from(applicationEvents)
      .where(
        and(
          eq(applicationEvents.userId, userId),
          isNull(applicationEvents.revertedAt),
        ),
      )
      .orderBy(
        asc(applicationEvents.eventTimestamp),
        asc(applicationEvents.createdAt),
      ),
  ]);

  const eventsById = new Map<string, ProgressEvent[]>();
  for (const { applicationId, ...event } of events) {
    const list = eventsById.get(applicationId);
    if (list) list.push(event);
    else eventsById.set(applicationId, [event]);
  }

  return rows.map((row) => ({
    resumeVersionId: row.resumeVersionId,
    ...summarizeProgress({
      appliedAt: row.appliedAt,
      currentStatus: row.currentStatus,
      events: eventsById.get(row.id) ?? [],
    }),
  }));
}

/** How far applications got, for every period, from one read. */
export async function getFunnels(
  userId: string,
  db: Database = getDb(),
  now: Date = new Date(),
): Promise<Record<FunnelPeriod, Funnel>> {
  const progress = await loadApplicationProgress(userId, db);
  const periods = Object.keys(FUNNEL_PERIODS) as FunnelPeriod[];
  return Object.fromEntries(
    periods.map((period) => [period, funnelForPeriod(progress, period, now)]),
  ) as Record<FunnelPeriod, Funnel>;
}

/**
 * How far the applications sent with each resume got, by resume id; null
 * holds the ones with no resume recorded.
 */
export async function getResumeFunnels(
  userId: string,
  db: Database = getDb(),
): Promise<Map<string | null, Funnel>> {
  const progress = await loadApplicationProgress(userId, db);
  return new Map(
    [...Map.groupBy(progress, (item) => item.resumeVersionId)].map(
      ([id, sent]) => [id, funnelForPeriod(sent, "all", new Date())],
    ),
  );
}
