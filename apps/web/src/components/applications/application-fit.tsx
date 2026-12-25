import { FIT_RATINGS } from "@trackr/domain";
import Link from "next/link";
import { DateText } from "@/components/date-text";
import type { StoredFit } from "@/server/fit/types";
import { DetailSection } from "./detail-section";
import { FitBadge } from "./fit-badge";
import { ScoreFitButton } from "./score-fit-button";

function Criterion({
  criterion,
}: {
  criterion: StoredFit["criteria"][number];
}) {
  const filled = FIT_RATINGS.indexOf(criterion.rating) / 4;
  return (
    <li>
      <div className="flex items-center gap-3">
        <p className="flex-1 font-medium">{criterion.label}</p>
        <div
          className="h-[5px] w-20 bg-muted"
          role="img"
          aria-label={`${criterion.points} of ${criterion.max} points`}
        >
          <div
            className="h-full bg-status-interview"
            style={{ width: `${filled * 100}%` }}
          />
        </div>
        <p className="w-13 text-right font-condensed text-xs font-medium text-muted-foreground tabular-nums">
          {criterion.points} of {criterion.max}
        </p>
      </div>
      <p className="text-muted-foreground">
        {criterion.reason}
        {!criterion.stated && (
          <> The posting doesn&apos;t say, so this scores low.</>
        )}
      </p>
      {criterion.evidence && <p>“{criterion.evidence}”</p>}
    </li>
  );
}

/**
 * How well the job fits the person's resume: the four parts of the score,
 * each with the posting's words behind it, and what the resume doesn't show.
 */
export function ApplicationFit({
  applicationId,
  fit,
  scoredAt,
  current,
  description,
  hasProfile,
  canScore,
}: {
  applicationId: string;
  fit: StoredFit | null;
  scoredAt: Date | null;
  /** Scored against the current profile and rubric. */
  current: boolean;
  description: string | null;
  hasProfile: boolean;
  /** Scoring is available to this account right now. */
  canScore: boolean;
}) {
  return (
    <DetailSection
      id="fit"
      title="Fit"
      action={fit && <FitBadge score={fit.score} stale={!current} />}
    >
      {fit ? (
        <>
          {fit.summary && <p>{fit.summary}</p>}
          <ul className="mt-1 flex flex-col gap-3">
            {fit.criteria.map((criterion) => (
              <Criterion key={criterion.key} criterion={criterion} />
            ))}
          </ul>
          {fit.gaps.length > 0 && (
            <p className="mt-1">
              <span className="font-medium">
                Asked for, not on your resume:
              </span>{" "}
              {fit.gaps.join(", ")}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-condensed text-xs font-medium text-muted-foreground">
              {current
                ? "Scored by Claude"
                : "Your resume or preferences changed since this was scored"}
              {scoredAt && (
                <>
                  , <DateText date={scoredAt} relative />
                </>
              )}
            </p>
            {canScore && !current && (
              <ScoreFitButton applicationId={applicationId} rescore />
            )}
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 text-muted-foreground">
            {!hasProfile ? (
              <>
                <Link href="/settings" className="link">
                  Add your resume
                </Link>{" "}
                to see how well this job fits you.
              </>
            ) : !description ? (
              "Add the job description with Edit to see how well this job fits you."
            ) : canScore ? (
              "Not scored yet."
            ) : (
              "Scoring new jobs needs an account. The demo's saved jobs show examples."
            )}
          </p>
          {hasProfile && description && canScore && (
            <ScoreFitButton applicationId={applicationId} />
          )}
        </div>
      )}

      {description && (
        <details>
          <summary className="w-fit cursor-pointer rounded-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
            Job description
          </summary>
          <p className="mt-2 max-h-96 overflow-y-auto break-words whitespace-pre-wrap text-muted-foreground">
            {description}
          </p>
        </details>
      )}
    </DetailSection>
  );
}
