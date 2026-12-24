import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { ReviewQueue } from "@/components/activity/review-queue";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { requireUser } from "@/server/auth/session";
import { listOpenReviewItems } from "@/server/services/review";

export const metadata: Metadata = { title: "Review" };

export default async function ReviewPage() {
  const user = await requireUser();
  const items = await listOpenReviewItems(user.id);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Review"
        description="Callback wasn't sure about these. Nothing changes until you decide."
      />
      {items.length === 0 ? (
        <EmptyState
          icon={CircleCheck}
          title="Nothing to review"
          description="When Callback isn't sure about something, such as a possible duplicate, it asks you here."
        />
      ) : (
        <ReviewQueue items={items} />
      )}
    </div>
  );
}
