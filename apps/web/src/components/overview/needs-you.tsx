import { dueMoment, INTERVIEW_TYPE_LABELS } from "@trackr/domain";
import { Inbox, Unplug } from "lucide-react";
import Link from "next/link";
import {
  AssessmentDoneButton,
  AssessmentDueButton,
} from "@/components/applications/assessment-actions";
import { CompanyAvatar } from "@/components/applications/company-avatar";
import { DateText, DateTimeText } from "@/components/date-text";
import { DueDate, DueIn } from "@/components/due-text";
import { Button } from "@/components/ui/button";
import { daysSince, quietFor, timeUntil } from "@/lib/overview";
import type { Agenda } from "@/server/services/agenda";
import { LogFollowUpButton } from "@/components/applications/log-follow-up-button";
import { SectionCard } from "./section-card";

const MAX_FOLLOW_UPS = 3;

/** Gmail has stopped, and when it was last read. */
export type GmailProblem = {
  state: "reconnect" | "not-syncing";
  lastSyncedAt: Date | null;
};

/** One thing waiting: what, how soon, and the way to deal with it. */
export function NeedsYouItem({
  icon,
  title,
  href,
  urgent,
  detail,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  href?: string;
  /** How soon, or how late, in red. */
  urgent?: React.ReactNode;
  detail?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <li className="flex min-h-11 items-center gap-3 border-t py-2 lg:gap-3.5">
      <span className="flex size-5 shrink-0 items-center justify-center">
        {icon}
      </span>
      <p className="min-w-0 flex-1">
        {href ? (
          <Link
            href={href}
            className="rounded-sm font-semibold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {title}
          </Link>
        ) : (
          <span className="font-semibold">{title}</span>
        )}{" "}
        {urgent && (
          <span className="font-semibold whitespace-nowrap text-now">
            {urgent}
          </span>
        )}{" "}
        <span className="text-muted-foreground max-sm:block max-sm:text-xs">
          {detail}
        </span>
      </p>
      {action}
    </li>
  );
}

/** Everything waiting on the person, each with the way to deal with it. */
export function NeedsYou({
  agenda: { interviews, assessments, assessmentsInReview, followUps, reviews },
  gmail,
  now,
}: {
  agenda: Agenda;
  gmail: GmailProblem | null;
  now: Date;
}) {
  const more = followUps.slice(MAX_FOLLOW_UPS);
  const empty =
    interviews.length === 0 &&
    assessments.length === 0 &&
    followUps.length === 0 &&
    !reviews &&
    !gmail;

  const logo = (company: {
    companyName: string;
    companyDomain: string | null;
  }) => (
    <CompanyAvatar
      name={company.companyName}
      domain={company.companyDomain}
      className="size-5 rounded-sm"
    />
  );

  const assessmentItem = ({
    applicationId,
    eventId,
    companyName,
    companyDomain,
    due,
  }: Agenda["assessments"][number]) => (
    <NeedsYouItem
      key={eventId}
      icon={logo({ companyName, companyDomain })}
      title={companyName}
      href={`/applications/${applicationId}`}
      urgent={due && <DueIn due={due} now={now} />}
      detail={
        due ? (
          <>
            Assessment, <DueDate due={due} />
          </>
        ) : (
          "Assessment, no due date"
        )
      }
      action={
        <div className="flex shrink-0 gap-2">
          {!due && (
            <AssessmentDueButton
              eventId={eventId}
              companyName={companyName}
              due={due}
            />
          )}
          <AssessmentDoneButton
            applicationId={applicationId}
            companyName={companyName}
          />
        </div>
      }
    />
  );

  // Whatever has a date comes first, soonest at the top.
  const dated = [
    ...interviews.map((interview) => ({
      at: interview.at,
      item: (
        <NeedsYouItem
          key={`${interview.applicationId}-${interview.at.toISOString()}`}
          icon={logo(interview)}
          title={interview.companyName}
          href={`/applications/${interview.applicationId}`}
          urgent={timeUntil(interview.at, now)}
          detail={
            <>
              {INTERVIEW_TYPE_LABELS[interview.interviewType]},{" "}
              <DateTimeText date={interview.at} withZone />
            </>
          }
          action={
            interview.meetingUrl && (
              <Button asChild variant="outline" size="sm">
                <a
                  href={interview.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Join link for ${interview.companyName}`}
                >
                  Join link
                </a>
              </Button>
            )
          }
        />
      ),
    })),
    ...assessments.flatMap((assessment) =>
      assessment.due
        ? [{ at: dueMoment(assessment.due), item: assessmentItem(assessment) }]
        : [],
    ),
    ...assessmentsInReview.map(({ id, due, ...company }) => ({
      at: dueMoment(due),
      item: (
        <NeedsYouItem
          key={id}
          icon={logo(company)}
          title={company.companyName}
          urgent={<DueIn due={due} now={now} />}
          detail={
            <>
              Assessment to review, <DueDate due={due} />
            </>
          }
          action={
            <Button asChild variant="outline" size="sm">
              <Link
                href="/review"
                aria-label={`Review the email from ${company.companyName}`}
              >
                Review
              </Link>
            </Button>
          }
        />
      ),
    })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  const followUpItem = (followUp: Agenda["followUps"][number]) => (
    <NeedsYouItem
      key={followUp.applicationId}
      icon={logo(followUp)}
      title={followUp.companyName}
      href={`/applications/${followUp.applicationId}`}
      urgent={
        followUp.kind === "AFTER_INTERVIEW"
          ? `${daysSince(followUp.quietSince, now)} since your interview`
          : quietFor(followUp.quietSince, now)
      }
      detail={followUp.jobTitle}
      action={
        <LogFollowUpButton
          applicationId={followUp.applicationId}
          companyName={followUp.companyName}
        />
      }
    />
  );

  return (
    <SectionCard id="needs-you" title="Needs you">
      {empty ? (
        <p className="border-t pt-3 text-muted-foreground">
          Nothing right now. Interviews, assessments, follow-ups that are due
          and emails to review show up here.
        </p>
      ) : (
        <ul className="grid gap-x-8 lg:grid-cols-2">
          {dated.map(({ item }) => item)}
          {assessments.filter(({ due }) => !due).map(assessmentItem)}
          {gmail && (
            <NeedsYouItem
              icon={<Unplug className="size-4" aria-hidden="true" />}
              title={
                gmail.state === "reconnect"
                  ? "Gmail needs reconnecting"
                  : "Gmail isn't syncing"
              }
              detail={
                gmail.lastSyncedAt && (
                  <>
                    Nothing read since <DateText date={gmail.lastSyncedAt} />
                  </>
                )
              }
              action={
                <Button asChild variant="outline" size="sm">
                  <Link href="/integrations">
                    {gmail.state === "reconnect" ? "Reconnect" : "Check"}
                  </Link>
                </Button>
              }
            />
          )}
          {reviews > 0 && (
            <NeedsYouItem
              icon={<Inbox className="size-4" aria-hidden="true" />}
              title={
                reviews === 1
                  ? "1 item to review"
                  : `${reviews} items to review`
              }
              detail="Callback wasn't sure and is asking you"
              action={
                <Button asChild size="sm">
                  <Link href="/review">Review</Link>
                </Button>
              }
            />
          )}
          {followUps.slice(0, MAX_FOLLOW_UPS).map(followUpItem)}
          {more.length > 0 && (
            <li className="border-t pt-2.5 lg:col-span-2">
              <details>
                <summary className="w-fit cursor-pointer rounded-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
                  {more.length} more due a follow-up
                </summary>
                <ul className="mt-2.5 grid gap-x-8 lg:grid-cols-2">
                  {more.map(followUpItem)}
                </ul>
              </details>
            </li>
          )}
        </ul>
      )}
    </SectionCard>
  );
}
