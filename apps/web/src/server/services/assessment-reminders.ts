import "server-only";
import { dueReminder, type Due } from "@trackr/domain";
import { and, eq, sql } from "drizzle-orm";
import { publicEnv } from "@/lib/env";
import { formatDateTime, formatShortDate } from "@/lib/format";
import { getDb } from "@/server/db/client";
import { notifications, users, userSettings } from "@/server/db/schema";
import type { Database } from "@/server/db/types";
import { reminderEmailConfig } from "@/server/env";
import type { Fetch } from "@/server/integrations/google-oauth";
import { EmailNotSentError, sendEmail } from "@/server/integrations/resend";
import { listAssessments } from "./assessments";

/** When it's due, as exactly as it is known, on the person's own clock. */
function dueText(due: Due, now: Date, timeZone: string): string {
  if (due.kind === "day") {
    return formatShortDate(new Date(due.on), { now, timeZone: "UTC" });
  }
  const at = formatDateTime(new Date(due.at), {
    now,
    timeZone,
    withZone: true,
  });
  return due.kind === "counted" ? `around ${at}` : at;
}

/**
 * Emails a reminder for every assessment due soon, and adds it to the
 * notification center. Run after each scheduled Gmail check. Each reminder
 * is recorded only if its email was accepted, so a failed one is tried again
 * on the next run and a sent one never repeats. Returns how many were sent.
 */
export async function sendAssessmentReminders(
  { now = new Date(), fetchImpl }: { now?: Date; fetchImpl?: Fetch } = {},
  db: Database = getDb(),
): Promise<number> {
  const config = reminderEmailConfig();
  if (!config) return 0;
  const [user] = await db
    .select({
      id: users.id,
      enabled: userSettings.assessmentRemindersEnabled,
      timeZone: userSettings.timeZone,
    })
    .from(users)
    .leftJoin(userSettings, eq(userSettings.userId, users.id))
    .where(
      and(eq(sql`lower(${users.email})`, config.to), eq(users.isDemo, false)),
    );
  if (!user || user.enabled === false) return 0;
  const timeZone = user.timeZone ?? "UTC";
  const origin = publicEnv().NEXT_PUBLIC_APP_URL;

  const { waiting, inReview } = await listAssessments(user.id, { now }, db);
  const items = [
    ...waiting.map((item) => ({
      ...item,
      about: `Your assessment for ${item.jobTitle} at ${item.companyName}`,
      action: `See it or mark it done: ${origin}/applications/${item.applicationId}`,
    })),
    ...inReview.map((item) => ({
      ...item,
      applicationId: null,
      jobTitle: null,
      about: `An assessment from ${item.companyName}`,
      action: `Its email is still waiting for you in Review: ${origin}/review`,
    })),
  ];

  let sent = 0;
  for (const item of items) {
    const { due } = item;
    const reminder = due && dueReminder(due, now, timeZone);
    if (!reminder) continue;
    const when = dueText(due, now, timeZone);
    const title = `${item.companyName} assessment due ${when}`;
    // A changed date is a new deadline, with reminders of its own.
    const dedupeKey = `due:${item.sourceKey}:${due.kind === "day" ? due.on : due.at}:${reminder}`;
    try {
      await db.transaction(async (tx) => {
        const added = await tx
          .insert(notifications)
          .values({
            userId: user.id,
            applicationId: item.applicationId,
            type: "ASSESSMENT_DUE",
            title,
            body: item.jobTitle,
            dedupeKey,
          })
          .onConflictDoNothing({
            target: [notifications.userId, notifications.dedupeKey],
          })
          .returning({ id: notifications.id });
        if (added.length === 0) return;
        await sendEmail(
          config.apiKey,
          {
            to: config.to,
            subject: title,
            text: [
              `${item.about} is due ${when}.`,
              item.action,
              `Turn these emails off in Settings: ${origin}/settings`,
            ].join("\n\n"),
            idempotencyKey: `${user.id}:${dedupeKey}`,
          },
          fetchImpl,
        );
        sent++;
      });
    } catch (error) {
      console.error("assessment_reminder_failed", {
        error: error instanceof Error ? error.name : "unknown",
        status: error instanceof EmailNotSentError ? error.status : undefined,
      });
    }
  }
  return sent;
}
