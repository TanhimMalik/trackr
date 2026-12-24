import Link from "next/link";
import { CompanyAvatar } from "@/components/applications/company-avatar";
import { TimelineEventAction } from "@/components/applications/timeline-event-action";
import { DateText } from "@/components/date-text";
import { describeEvent, eventActionFor } from "@/lib/applications/timeline";
import type { listRecentAutomation } from "@/server/services/activity";
import { SectionCard } from "./section-card";

/** What Callback changed on its own: the sentence it read, how sure it was, and Undo. */
export function RecentChanges({
  items,
}: {
  items: Awaited<ReturnType<typeof listRecentAutomation>>;
}) {
  return (
    <SectionCard
      id="recent-changes"
      title="Changed by Callback"
      action={
        <Link href="/activity?source=automatic" className="text-xs link">
          View all
        </Link>
      }
    >
      {items.length === 0 ? (
        <p className="border-t pt-3 text-muted-foreground">
          Nothing yet.{" "}
          <Link href="/integrations" className="link">
            Connect Gmail or the browser extension
          </Link>{" "}
          and the updates they make show up here.
        </p>
      ) : (
        <ul>
          {items.map((item) => {
            const { title, source } = describeEvent(item);
            const quote = item.email?.evidence ?? item.email?.snippet;
            const action = eventActionFor(item, item.application.activeEvents);
            return (
              <li
                key={item.id}
                className="grid min-h-11 grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-x-3 border-t py-2 xl:grid-cols-[20px_19rem_minmax(0,1fr)_13rem_4rem] xl:gap-x-3.5"
              >
                <CompanyAvatar
                  name={item.application.companyName}
                  domain={item.application.companyDomain}
                  className="size-5 rounded-sm"
                />
                <Link
                  href={`/applications/${item.application.id}`}
                  className="truncate rounded-sm outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="font-semibold">
                    {item.application.companyName}
                  </span>{" "}
                  {title}
                </Link>
                <p className="line-clamp-2 text-muted-foreground max-xl:col-span-2 max-xl:col-start-2 max-xl:row-start-2 xl:line-clamp-1">
                  {quote && `“${quote}”`}
                </p>
                <p className="truncate font-condensed text-xs font-medium text-muted-foreground max-xl:col-span-2 max-xl:col-start-2 max-xl:row-start-3 xl:text-right">
                  {source.label}
                  {source.confidence !== null && `, ${source.confidence}% sure`}
                  , <DateText date={item.eventTimestamp} relative />
                </p>
                <div className="flex justify-end">
                  {action === "undo" && (
                    <TimelineEventAction
                      eventId={item.id}
                      action="undo"
                      label={`${item.application.companyName}: ${title}`}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
