"use client";

import { APPLICATION_EVENT_LABELS } from "@trackr/domain";
import { useState } from "react";
import {
  applyEmailReviewAction,
  createApplicationFromEmailAction,
  dismissEmailReviewAction,
} from "@/app/(app)/review/actions";
import { DateText } from "@/components/date-text";
import { DueDate } from "@/components/due-text";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { gmailMessageUrl } from "@/lib/gmail";
import type { EmailReview as Item } from "@/server/services/review";
import { ReviewApplication } from "./review-application";
import { ReviewItem } from "./review-item";
import { useDecision } from "./use-decision";

function question({ kind, candidate }: Item): string {
  if (!candidate) return "Track this job?";
  return kind === "EMAIL_POSSIBLE_MATCH"
    ? `Is this about ${candidate.companyName}?`
    : `Update ${candidate.companyName}?`;
}

/** One email Callback wasn't sure about: what it says, and what it would do. */
export function EmailReview({ item }: { item: Item }) {
  const { email, candidate } = item;
  const [companyName, setCompanyName] = useState(email.companyName ?? "");
  const [jobTitle, setJobTitle] = useState(email.jobTitle ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { heading, pending, decide } = useDecision(setErrors);

  const update = item.eventType && APPLICATION_EVENT_LABELS[item.eventType];
  const quote = email.evidence ?? email.snippet;
  const gmailUrl = gmailMessageUrl(email.gmailMessageId);

  const dismiss = (
    <Button
      variant="ghost"
      disabled={pending}
      onClick={() => decide(() => dismissEmailReviewAction(item.id))}
    >
      Dismiss
    </Button>
  );

  return (
    <ReviewItem
      question={question(item)}
      headingRef={heading}
      evidence={
        <>
          <p>
            <span className="font-medium">
              {email.senderName ?? email.senderEmail}
            </span>{" "}
            {email.subject}
          </p>
          {quote && (
            <blockquote className="max-w-prose text-muted-foreground">
              “{quote}”
            </blockquote>
          )}
          <p className="flex flex-wrap gap-x-3 font-condensed text-xs font-medium text-muted-foreground">
            <DateText date={email.receivedAt} />
            {email.senderName && email.senderEmail && (
              <span className="min-w-0 truncate">{email.senderEmail}</span>
            )}
            {email.confidence !== null && (
              <span>{Math.round(email.confidence * 100)}% sure</span>
            )}
            {gmailUrl && (
              <a
                href={gmailUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="link"
              >
                Open in Gmail
              </a>
            )}
          </p>
        </>
      }
    >
      {update && (
        <p className="text-muted-foreground">
          Callback would record{" "}
          <span className="font-medium text-foreground">{update}</span>
          {item.due && (
            <>
              , due <DueDate due={item.due} />,
            </>
          )}
          {candidate ? " here:" : " on a new application:"}
        </p>
      )}
      {candidate ? (
        <>
          <ReviewApplication application={candidate} />
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={pending}
              onClick={() => decide(() => applyEmailReviewAction(item.id))}
            >
              Apply update
            </Button>
            {/* The suggestion may be wrong: a second application to the same company. */}
            <Button
              variant="outline"
              disabled={pending}
              onClick={() =>
                decide(() =>
                  createApplicationFromEmailAction(item.id, {
                    companyName: email.companyName ?? candidate.companyName,
                    jobTitle: email.jobTitle ?? "Role not specified",
                  }),
                )
              }
            >
              Track as new application
            </Button>
            {dismiss}
          </div>
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Company" error={errors.companyName}>
              {(control) => (
                <Input
                  {...control}
                  value={companyName}
                  onChange={(event) => setCompanyName(event.target.value)}
                />
              )}
            </FormField>
            <FormField label="Role" error={errors.jobTitle}>
              {(control) => (
                <Input
                  {...control}
                  value={jobTitle}
                  onChange={(event) => setJobTitle(event.target.value)}
                />
              )}
            </FormField>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={pending}
              onClick={() =>
                decide(() =>
                  createApplicationFromEmailAction(item.id, {
                    companyName,
                    jobTitle,
                  }),
                )
              }
            >
              Add application
            </Button>
            {dismiss}
          </div>
        </>
      )}
    </ReviewItem>
  );
}
