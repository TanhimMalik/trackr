import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import type { EmailPreview } from "@/lib/applications/timeline";
import { emails } from "@/server/db/schema";
import type { ApplicationEvent, Database } from "@/server/db/types";

/** Adds what was kept of the email behind each event, or null without one. */
export async function withEmailPreviews<
  Event extends Pick<ApplicationEvent, "sourceType" | "sourceReference">,
>(
  userId: string,
  events: Event[],
  db: Database,
): Promise<(Event & { email: EmailPreview | null })[]> {
  const messageIds = events.flatMap((event) =>
    event.sourceType === "EMAIL" && event.sourceReference
      ? [event.sourceReference]
      : [],
  );
  const previews =
    messageIds.length === 0
      ? []
      : await db
          .select({
            gmailMessageId: emails.gmailMessageId,
            senderName: emails.senderName,
            senderEmail: emails.senderEmail,
            subject: emails.subject,
            snippet: emails.snippet,
            extracted: emails.extractedJson,
          })
          .from(emails)
          .where(
            and(
              eq(emails.userId, userId),
              inArray(emails.gmailMessageId, messageIds),
            ),
          );
  const byMessage = new Map(
    previews.map(({ extracted, ...preview }) => [
      preview.gmailMessageId,
      {
        ...preview,
        evidence:
          typeof extracted?.evidence === "string" ? extracted.evidence : null,
      },
    ]),
  );

  return events.map((event) => ({
    ...event,
    email:
      event.sourceType === "EMAIL" && event.sourceReference
        ? (byMessage.get(event.sourceReference) ?? null)
        : null,
  }));
}
