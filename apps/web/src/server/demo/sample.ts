import "server-only";
import {
  applicationTrack,
  computeFit,
  DEFAULT_FOLLOW_UP_AFTER_DAYS,
  fitPostingText,
  followUpReminders,
} from "@trackr/domain";
import type { TimelineItem } from "@/components/applications/application-timeline";
import { planApplication } from "@/server/services/demo-workspace";
import { toStatusEvent } from "@/server/services/events";
import { DEMO_APPLICATIONS } from "./applications";
import { DEMO_TABS } from "./tabs";

/**
 * The demo's application to a company, worked out the way a new demo
 * workspace would show it, for pages that have no workspace to read.
 */
export function sampleApplication(company: string, now: Date) {
  const demo = DEMO_APPLICATIONS.find(
    ({ companyName }) => companyName === company,
  );
  if (!demo) throw new Error(`The demo has no application to ${company}`);
  const { application, events, emails, interviews } = planApplication(
    crypto.randomUUID(),
    demo,
    now,
  );
  const [followUp] = followUpReminders(
    [
      {
        id: application.id,
        companyName: application.companyName,
        status: application.currentStatus,
        lastActivityAt: application.lastActivityAt,
        latestInterview: interviews.length
          ? { id: application.id, scheduledAt: interviews.at(-1)!.scheduledAt }
          : null,
      },
    ],
    { afterDays: DEFAULT_FOLLOW_UP_AFTER_DAYS },
    now,
  );
  const emailById = new Map(
    emails.map((email) => [email.gmailMessageId, email]),
  );

  return {
    companyName: application.companyName,
    companyDomain: application.companyDomain ?? null,
    jobTitle: application.jobTitle,
    currentStatus: application.currentStatus,
    lastActivityAt: application.lastActivityAt,
    track: applicationTrack(events.map(toStatusEvent), now),
    nextInterview:
      interviews.find(({ scheduledAt }) => scheduledAt > now) ?? null,
    followUpSince: followUp?.quietSince ?? null,
    events: events.map((event): TimelineItem => {
      const email = emailById.get(event.sourceReference ?? "");
      return {
        ...event,
        revertedAt: null,
        email: email
          ? {
              gmailMessageId: email.gmailMessageId,
              senderName: email.senderName,
              senderEmail: email.senderEmail,
              subject: email.subject,
              snippet: email.snippet,
              evidence: email.extractedJson.evidence,
            }
          : null,
      };
    }),
  };
}

export type SampleApplication = ReturnType<typeof sampleApplication>;

/** How well a job post in the demo's sample browser window fits its resume. */
export function sampleFit(company: string) {
  const posting = DEMO_TABS.find(
    (tab) => tab.posting?.companyName === company,
  )?.posting;
  if (!posting) throw new Error(`The demo has no job post from ${company}`);
  const { companyName, jobTitle } = posting;
  const { score, summary, criteria } = computeFit(
    posting.ratings,
    fitPostingText(posting),
  );
  // The part that cost the most points is what the summary is about.
  const [quoted] = criteria
    .filter(({ evidence }) => evidence)
    .sort((a, b) => b.max - b.points - (a.max - a.points));
  return {
    companyName,
    jobTitle,
    score,
    summary,
    quote: quoted?.evidence ?? null,
  };
}
