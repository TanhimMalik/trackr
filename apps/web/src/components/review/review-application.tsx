import Link from "next/link";
import { CompanyAvatar } from "@/components/applications/company-avatar";
import { StatusBadge } from "@/components/applications/status-badge";
import { DateText } from "@/components/date-text";
import type { ReviewApplication as Application } from "@/server/services/review";

/** An application a decision is about, linking to its details. */
export function ReviewApplication({
  application,
}: {
  application: Application;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <CompanyAvatar
        name={application.companyName}
        domain={application.companyDomain}
        className="mt-0.5 size-5 rounded-sm"
      />
      <div className="min-w-0 space-y-0.5">
        <p>
          <Link
            href={`/applications/${application.id}`}
            className="rounded-sm font-semibold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {application.companyName}
          </Link>{" "}
          <span className="font-condensed font-medium text-muted-foreground">
            {application.jobTitle}
          </span>
        </p>
        <p className="flex flex-wrap items-center gap-x-3">
          <StatusBadge status={application.status} />
          {application.appliedAt && application.status !== "APPLIED" && (
            <span className="font-condensed text-xs font-medium text-muted-foreground">
              Applied <DateText date={application.appliedAt} />
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
