"use client";

import {
  keepBothAction,
  mergeDuplicateAction,
} from "@/app/(app)/review/actions";
import { Button } from "@/components/ui/button";
import type { DuplicateReview as Item } from "@/server/services/review";
import { ReviewApplication } from "./review-application";
import { ReviewItem } from "./review-item";
import { useDecision } from "./use-decision";

/** Two applications that may be the same one. */
export function DuplicateReview({ item }: { item: Item }) {
  const { heading, pending, decide } = useDecision();

  return (
    <ReviewItem
      question="Is this the same application?"
      headingRef={heading}
      evidence={
        <p className="max-w-prose text-muted-foreground">
          The extension recorded an application that looks like one you already
          track.
          {item.matchReasons.length > 0 && ` ${item.matchReasons.join(". ")}.`}
        </p>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <h3 className="text-xs text-muted-foreground">Just recorded</h3>
          <ReviewApplication application={item.application} />
        </div>
        {item.candidate && (
          <div className="space-y-1">
            <h3 className="text-xs text-muted-foreground">Already tracked</h3>
            <ReviewApplication application={item.candidate} />
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {item.candidate && (
          <Button
            disabled={pending}
            onClick={() => decide(() => mergeDuplicateAction(item.id))}
          >
            Merge them
          </Button>
        )}
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => decide(() => keepBothAction(item.id))}
        >
          Keep both
        </Button>
      </div>
    </ReviewItem>
  );
}
