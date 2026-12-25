import { History, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActivityFeed } from "@/components/activity/activity-feed";
import { ActivitySourceFilter } from "@/components/activity/activity-source-filter";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  activityHref,
  parseActivityFilters,
  type ActivityFilters,
} from "@/lib/activity/activity";
import { requireUser } from "@/server/auth/session";
import { listActivity } from "@/server/services/activity";

export const metadata: Metadata = { title: "Activity" };

export default async function ActivityPage({
  searchParams,
}: PageProps<"/activity">) {
  const user = await requireUser();
  const params = await searchParams;
  // Installed copies of the extension still link to the old review tab.
  if (params.tab === "review") redirect("/review");

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Activity" />
      <AllActivity userId={user.id} filters={parseActivityFilters(params)} />
    </div>
  );
}

async function AllActivity({
  userId,
  filters: { source, before },
}: {
  userId: string;
  filters: ActivityFilters;
}) {
  const { items, next } = await listActivity(userId, { source, before });

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <ActivitySourceFilter source={source} />
        {before && (
          <Button variant="ghost" size="sm" asChild>
            <Link href={activityHref({ source })}>Back to newest</Link>
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        before || source !== "all" ? (
          <EmptyState
            icon={SearchX}
            title="Nothing here"
            description={
              before
                ? "There's no older activity."
                : source === "automatic"
                  ? "Callback hasn't recorded anything yet."
                  : "You haven't recorded anything yourself yet."
            }
            action={
              <Button variant="outline" asChild>
                <Link href={activityHref({ source: "all" })}>
                  Show all activity
                </Link>
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={History}
            title="No activity yet"
            description="What you add, and what Callback records from Gmail and the browser extension, shows up here."
          />
        )
      ) : (
        <>
          <ActivityFeed items={items} />
          {next && (
            <div className="flex justify-center">
              <Button variant="outline" asChild>
                <Link href={activityHref({ source, before: next })}>
                  Older activity
                </Link>
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
