import type { OpenReviewItem } from "@/server/services/review";
import { DuplicateReview } from "./duplicate-review";
import { EmailReview } from "./email-review";

/** Decisions Callback left to the person. */
export function ReviewQueue({ items }: { items: OpenReviewItem[] }) {
  return (
    <ul className="divide-y rounded-md bg-card px-4 sm:px-6">
      {items.map((item) => (
        <li key={item.id}>
          {item.kind === "POSSIBLE_DUPLICATE" ? (
            <DuplicateReview item={item} />
          ) : (
            <EmailReview item={item} />
          )}
        </li>
      ))}
    </ul>
  );
}
