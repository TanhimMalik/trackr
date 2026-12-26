import {
  APPLICATION_SOURCE_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  INTERVIEW_TYPE_LABELS,
  SOURCE_PLATFORM_LABELS,
} from "@trackr/domain";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DateText, DateTimeText } from "@/components/date-text";
import { DueDate, DueIn } from "@/components/due-text";
import { LogFollowUpButton } from "./log-follow-up-button";
import { Button } from "@/components/ui/button";
import { formatSalary } from "@/lib/format";
import { daysSince, quietFor, timeUntil } from "@/lib/overview";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { fitLlmConfig } from "@/server/env";
import { getAgenda } from "@/server/services/agenda";
import { getApplication } from "@/server/services/applications";
import { NotFoundError } from "@/server/services/errors";
import { fitIsCurrent, getResumeProfile } from "@/server/services/fit";
import { openReviewItemsFor } from "@/server/services/review";
import { ApplicationContacts } from "./application-contacts";
import { ApplicationDetailActions } from "./application-detail-actions";
import { ApplicationFit } from "./application-fit";
import { ApplicationInterviews } from "./application-interviews";
import { ApplicationNotes } from "./application-notes";
import { ApplicationTimeline } from "./application-timeline";
import {
  AssessmentDoneButton,
  AssessmentDueButton,
} from "./assessment-actions";
import { CompanyAvatar } from "./company-avatar";
import { DetailNotice, DetailSection } from "./detail-section";
import { formDefaultsFor } from "./form-defaults";

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  if (!children) return null;
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  );
}

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="block truncate link"
    >
      {children}
    </a>
  );
}

function displayUrl(url: string): string {
  try {
    const { host, pathname } = new URL(url);
    return `${host.replace(/^www\./, "")}${pathname === "/" ? "" : pathname}`;
  } catch {
    return url;
  }
}

/**
 * Everything about one application: who it is and what to do next, its
 * timeline, then the rest. Shared by the drawer and the full page.
 */
export async function ApplicationDetail({
  applicationId,
  variant,
}: {
  applicationId: string;
  variant: "drawer" | "page";
}) {
  const user = await requireUser();
  const now = new Date();
  const [detail, reviews, resume, agenda] = await Promise.all([
    getApplication(user.id, applicationId).catch((error: unknown) => {
      if (error instanceof NotFoundError) notFound();
      throw error;
    }),
    openReviewItemsFor(user.id, applicationId),
    getResumeProfile(user.id),
    getAgenda(user.id, { now }),
  ]);
  const { application, events, contacts, interviews } = detail;
  const salary = formatSalary(
    application.salaryMin,
    application.salaryMax,
    application.salaryCurrency,
  );
  const employmentType =
    application.employmentType &&
    EMPLOYMENT_TYPE_LABELS[application.employmentType];
  const summary = [application.location, salary, employmentType].filter(
    Boolean,
  );
  const upcoming = interviews.flatMap((interview) =>
    interview.status === "SCHEDULED" &&
    interview.scheduledAt &&
    interview.scheduledAt >= now
      ? [{ ...interview, scheduledAt: interview.scheduledAt }]
      : [],
  );
  const assessment = agenda.assessments.find(
    (waiting) => waiting.applicationId === application.id,
  );
  const followUp = agenda.followUps.find(
    (due) => due.applicationId === application.id,
  );
  // Before applying, the question is whether to; after, what has happened.
  const saved = application.currentStatus === "SAVED";
  const page = variant === "page";

  // In the drawer, the page behind already has the h1.
  const Title = page ? "h1" : "h2";

  const fit = (
    <ApplicationFit
      applicationId={application.id}
      fit={application.fit}
      scoredAt={application.fitScoredAt}
      current={fitIsCurrent(
        application.fit,
        application.fitScoredAt,
        resume?.updatedAt ?? null,
      )}
      description={application.jobDescription}
      hasProfile={resume !== null}
      canScore={!user.isDemo && fitLlmConfig() !== null}
    />
  );

  return (
    <article className="flex flex-col">
      {/* Laid out as the article's own children, so the title row can stay
          stuck for the whole scroll, not just while the header is in view. */}
      <header className="contents">
        <div
          className={cn(
            "flex items-start gap-3 pb-3",
            // In the drawer, who this is stays in view while scrolling.
            !page &&
              "sticky top-0 z-20 -mx-4 bg-card px-4 pt-4 pr-14 sm:-mx-6 sm:px-6 sm:pt-5 sm:pr-14",
          )}
        >
          <CompanyAvatar
            name={application.companyName}
            domain={application.companyDomain}
            className="size-11"
          />
          <div className="min-w-0 flex-1">
            <Title className="text-xl font-semibold tracking-tight break-words">
              {application.companyName}
            </Title>
            <p className="font-condensed font-medium break-words text-muted-foreground">
              {application.jobTitle}
            </p>
          </div>
        </div>
        {summary.length > 0 && (
          <p className="pb-3 text-muted-foreground">{summary.join(" · ")}</p>
        )}
        <ApplicationDetailActions
          applicationId={application.id}
          status={application.currentStatus}
          defaults={formDefaultsFor(application)}
          variant={variant}
        />
      </header>

      {upcoming[0] && (
        <DetailNotice
          action={
            upcoming[0].meetingUrl && (
              <Button asChild variant="outline" size="sm">
                <a
                  href={upcoming[0].meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Join link
                </a>
              </Button>
            )
          }
        >
          <span className="font-semibold">
            {INTERVIEW_TYPE_LABELS[upcoming[0].interviewType]}{" "}
            <span className="text-now">
              {timeUntil(upcoming[0].scheduledAt, now)}
            </span>
          </span>{" "}
          <span className="text-muted-foreground">
            <DateTimeText date={upcoming[0].scheduledAt} withZone />
          </span>
        </DetailNotice>
      )}
      {assessment && (
        <DetailNotice
          action={
            <div className="flex shrink-0 gap-2">
              <AssessmentDueButton
                eventId={assessment.eventId}
                companyName={application.companyName}
                due={assessment.due}
              />
              <AssessmentDoneButton
                applicationId={application.id}
                companyName={application.companyName}
              />
            </div>
          }
        >
          <span className="font-semibold">
            Assessment{" "}
            {assessment.due && (
              <span className="text-now">
                <DueIn due={assessment.due} now={now} />
              </span>
            )}
          </span>{" "}
          <span className="text-muted-foreground">
            {assessment.due ? <DueDate due={assessment.due} /> : "No due date"}
          </span>
        </DetailNotice>
      )}
      {followUp && (
        <DetailNotice
          action={
            <LogFollowUpButton
              applicationId={application.id}
              companyName={application.companyName}
            />
          }
        >
          <span className="font-semibold text-now">
            {followUp.kind === "AFTER_INTERVIEW"
              ? `${daysSince(followUp.quietSince, now)} since your interview`
              : quietFor(followUp.quietSince, now)}
          </span>{" "}
          <span className="text-muted-foreground">Time to follow up</span>
        </DetailNotice>
      )}
      {reviews.some((review) => review.kind === "POSSIBLE_DUPLICATE") && (
        <DetailNotice
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/review">Review</Link>
            </Button>
          }
        >
          This may be a duplicate of another {application.companyName}{" "}
          application.
        </DetailNotice>
      )}

      <div
        className={cn(
          "border-t",
          page && "lg:grid lg:grid-cols-[minmax(0,1fr)_24rem]",
        )}
      >
        <div className={cn("*:first:border-t-0", page && "lg:pr-6")}>
          {saved && fit}
          <DetailSection id="timeline" title="Timeline">
            <ApplicationTimeline
              events={events}
              status={application.currentStatus}
              followUpSince={followUp?.quietSince ?? null}
              upcoming={upcoming}
              now={now}
            />
          </DetailSection>
        </div>

        <div
          className={cn(page && "lg:border-l lg:pl-6 lg:*:first:border-t-0")}
        >
          <ApplicationNotes
            applicationId={application.id}
            notes={application.notes}
          />
          <ApplicationInterviews
            applicationId={application.id}
            interviews={interviews}
            contacts={contacts.map(({ id, name }) => ({ id, name }))}
          />
          <ApplicationContacts
            applicationId={application.id}
            contacts={contacts}
          />
          {!saved && fit}
          <DetailSection id="details" title="Details">
            <dl className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5">
              <Fact label="Applied">
                {application.appliedAt && (
                  <DateText date={application.appliedAt} />
                )}
              </Fact>
              <Fact label="Found through">
                {application.source &&
                  APPLICATION_SOURCE_LABELS[application.source]}
              </Fact>
              <Fact label="Application site">
                {SOURCE_PLATFORM_LABELS[application.sourcePlatform]}
              </Fact>
              <Fact label="Location">{application.location}</Fact>
              <Fact label="Employment type">{employmentType}</Fact>
              <Fact label="Salary">{salary}</Fact>
              <Fact label="Job posting">
                {application.jobUrl && (
                  <ExternalLink href={application.jobUrl}>
                    {displayUrl(application.jobUrl)}
                  </ExternalLink>
                )}
              </Fact>
              <Fact label="Company website">
                {application.companyDomain && (
                  <ExternalLink href={`https://${application.companyDomain}`}>
                    {application.companyDomain}
                  </ExternalLink>
                )}
              </Fact>
              <Fact label="Resume">{detail.resume?.name}</Fact>
            </dl>
          </DetailSection>
        </div>
      </div>
    </article>
  );
}
