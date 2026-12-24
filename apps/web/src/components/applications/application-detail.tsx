import {
  APPLICATION_SOURCE_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  SOURCE_PLATFORM_LABELS,
} from "@trackr/domain";
import { GitMerge } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DateText } from "@/components/date-text";
import { formatSalary } from "@/lib/format";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { fitLlmConfig } from "@/server/env";
import { getApplication } from "@/server/services/applications";
import { NotFoundError } from "@/server/services/errors";
import { fitIsCurrent, getResumeProfile } from "@/server/services/fit";
import { openReviewItemsFor } from "@/server/services/review";
import { ApplicationContacts } from "./application-contacts";
import { ApplicationDetailActions } from "./application-detail-actions";
import { ApplicationFit } from "./application-fit";
import { ApplicationInterviews } from "./application-interviews";
import { ApplicationTimeline } from "./application-timeline";
import { CompanyAvatar } from "./company-avatar";
import { formDefaultsFor } from "./form-defaults";
import { StatusBadge } from "./status-badge";

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2 sm:grid-cols-[8.5rem_1fr]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children ?? <Missing />}</dd>
    </div>
  );
}

const Missing = () => <span className="text-muted-foreground">—</span>;

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="block truncate text-primary-text underline-offset-4 hover:underline"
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
 * Everything about one application: header and actions, facts, notes and the
 * timeline. Shared by the drawer and the full page.
 */
export async function ApplicationDetail({
  applicationId,
  variant,
}: {
  applicationId: string;
  variant: "drawer" | "page";
}) {
  const user = await requireUser();
  const [detail, reviews, resume] = await Promise.all([
    getApplication(user.id, applicationId).catch((error: unknown) => {
      if (error instanceof NotFoundError) notFound();
      throw error;
    }),
    openReviewItemsFor(user.id, applicationId),
    getResumeProfile(user.id),
  ]);
  const { application, events, contacts, interviews } = detail;
  const salary = formatSalary(
    application.salaryMin,
    application.salaryMax,
    application.salaryCurrency,
  );

  // In the drawer, the page behind already has the h1.
  const Title = variant === "page" ? "h1" : "h2";

  return (
    <article className="flex flex-col gap-6">
      {/* Laid out as the article's own children, so the title row can stay
          stuck for the whole scroll, not just while the header is in view. */}
      <header className="contents">
        <div
          className={cn(
            "-mb-2 flex items-start gap-3",
            // In the drawer, who this is stays in view while scrolling.
            variant === "drawer" &&
              "sticky top-0 z-10 -mx-6 border-b bg-background px-6 pt-6 pr-14 pb-3",
          )}
        >
          <CompanyAvatar
            name={application.companyName}
            domain={application.companyDomain}
            className="size-11"
          />
          <div className="min-w-0 flex-1">
            <Title className="truncate text-lg leading-6 font-semibold tracking-tight">
              {application.companyName}
            </Title>
            <p className="truncate text-muted-foreground">
              {application.jobTitle}
            </p>
          </div>
          {variant === "drawer" && (
            <StatusBadge
              status={application.currentStatus}
              className="mt-1 shrink-0"
            />
          )}
        </div>
        <ApplicationDetailActions
          applicationId={application.id}
          status={application.currentStatus}
          defaults={formDefaultsFor(application)}
          variant={variant}
        />
      </header>

      {reviews.some((review) => review.kind === "POSSIBLE_DUPLICATE") && (
        <div className="flex items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3">
          <GitMerge
            className="size-4 shrink-0 text-warning"
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1">
            This may be a duplicate of another {application.companyName}{" "}
            application.
          </p>
          <Link
            href="/activity?tab=review"
            className="shrink-0 font-medium text-primary-text underline-offset-4 hover:underline"
          >
            Review
          </Link>
        </div>
      )}

      <section aria-labelledby="details-heading">
        <h2 id="details-heading" className="sr-only">
          Details
        </h2>
        <dl className="divide-y rounded-xl border bg-card px-4">
          <Fact label="Applied">
            {application.appliedAt && <DateText date={application.appliedAt} />}
          </Fact>
          <Fact label="Last activity">
            <DateText date={application.lastActivityAt} relative />
          </Fact>
          <Fact label="Found through">
            {application.source &&
              APPLICATION_SOURCE_LABELS[application.source]}
          </Fact>
          <Fact label="Applied through">
            {SOURCE_PLATFORM_LABELS[application.sourcePlatform]}
          </Fact>
          <Fact label="Location">{application.location}</Fact>
          <Fact label="Employment type">
            {application.employmentType &&
              EMPLOYMENT_TYPE_LABELS[application.employmentType]}
          </Fact>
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
      </section>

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

      <ApplicationInterviews
        applicationId={application.id}
        interviews={interviews}
        contacts={contacts.map(({ id, name }) => ({ id, name }))}
      />

      <ApplicationContacts applicationId={application.id} contacts={contacts} />

      {application.notes && (
        <section aria-labelledby="notes-heading" className="space-y-2">
          <h2 id="notes-heading" className="font-semibold">
            Notes
          </h2>
          <p className="whitespace-pre-wrap text-muted-foreground">
            {application.notes}
          </p>
        </section>
      )}

      <section aria-labelledby="activity-heading" className="space-y-3">
        <h2 id="activity-heading" className="font-semibold">
          Activity
        </h2>
        <ApplicationTimeline events={events} />
      </section>
    </article>
  );
}
