"use client";

import { APPLICATION_STATUS_LABELS } from "@trackr/domain";
import Link from "next/link";
import { EventDot } from "@/components/applications/application-track";
import { CompanyAvatar } from "@/components/applications/company-avatar";
import { StatusBadge } from "@/components/applications/status-badge";
import { TimelineEventAction } from "@/components/applications/timeline-event-action";
import { useMounted } from "@/hooks/use-mounted";
import { groupByDay } from "@/lib/activity/activity";
import { describeEvent, eventActionFor } from "@/lib/applications/timeline";
import { cn } from "@/lib/utils";
import type { ActivityItem } from "@/server/services/activity";

const META = "font-condensed text-xs font-medium text-muted-foreground";

const timeFormat = (timeZone: string | undefined) =>
  new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });

/**
 * Activity as one log, day by day. Days and times are in UTC while rendering
 * on the server and switch to the viewer's time zone once mounted.
 */
export function ActivityFeed({ items }: { items: ActivityItem[] }) {
  const mounted = useMounted();
  const timeZone = mounted ? undefined : "UTC";
  const groups = groupByDay(items, (item) => item.eventTimestamp, {
    timeZone,
  });
  const time = timeFormat(timeZone);

  return (
    <div className="rounded-md bg-card px-4" suppressHydrationWarning>
      {groups.map((group) => (
        <section
          key={group.key}
          aria-labelledby={`day-${group.key}`}
          className="border-t py-2 first:border-t-0 lg:grid lg:grid-cols-[6.5rem_minmax(0,1fr)] lg:gap-x-4"
        >
          <h2
            id={`day-${group.key}`}
            className="py-1 font-semibold lg:sticky lg:top-14 lg:self-start lg:py-0 lg:leading-9"
          >
            {group.label}
          </h2>
          <ol>
            {group.items.map((item) => (
              <ActivityRow
                key={item.id}
                item={item}
                time={time.format(item.eventTimestamp)}
              />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function ActivityRow({ item, time }: { item: ActivityItem; time: string }) {
  const { title, detail, source, transition, reverted } = describeEvent(item);
  const action = eventActionFor(item, item.application.activeEvents);
  const quote = item.email?.evidence ?? item.email?.snippet;

  return (
    <li className="group/event relative -mx-2 grid grid-cols-[11px_20px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-sm px-2 py-1.5 has-[a:hover]:bg-muted/50 lg:min-h-9 lg:grid-cols-[4rem_11px_20px_minmax(0,1fr)_8.5rem_7.5rem_5rem] lg:py-0 xl:grid-cols-[4rem_11px_20px_22rem_minmax(0,1fr)_8.5rem_7.5rem_5rem]">
      <span className="flex lg:col-start-2 lg:row-start-1">
        <EventDot automatic={source.automatic} />
        <span className="sr-only">
          {source.automatic ? "Recorded by Callback" : "Added by you"}
        </span>
      </span>
      <CompanyAvatar
        name={item.application.companyName}
        domain={item.application.companyDomain}
        className="size-5 rounded-sm lg:col-start-3 lg:row-start-1"
      />
      <Link
        href={`/applications/${item.application.id}`}
        className="col-span-2 min-w-0 outline-none after:absolute after:inset-0 after:rounded-sm focus-visible:after:ring-3 focus-visible:after:ring-ring/50 lg:col-span-1 lg:col-start-4 lg:row-start-1 lg:truncate"
      >
        <span className="font-semibold">{item.application.companyName}</span>{" "}
        <span className={cn(reverted && "text-muted-foreground line-through")}>
          {title}
        </span>
        {detail && <span className="text-muted-foreground"> {detail}</span>}
      </Link>
      {quote && (
        <p className="truncate text-muted-foreground max-xl:hidden xl:col-start-5 xl:row-start-1">
          “{quote}”
        </p>
      )}
      <div className="col-start-3 row-start-2 flex min-w-0 flex-wrap items-center gap-x-3 lg:contents">
        <time
          dateTime={item.eventTimestamp.toISOString()}
          className={cn(
            META,
            "whitespace-nowrap lg:col-start-1 lg:row-start-1",
          )}
          suppressHydrationWarning
        >
          {time}
        </time>
        {transition && !reverted && (
          <span
            className="flex min-w-0 lg:col-start-5 lg:row-start-1 xl:col-start-6"
            title={`From ${APPLICATION_STATUS_LABELS[transition.from]}`}
          >
            <span className="sr-only">Moved to </span>
            <StatusBadge status={transition.to} />
          </span>
        )}
        <span
          className={cn(
            META,
            "truncate lg:col-start-6 lg:row-start-1 xl:col-start-7",
          )}
        >
          {reverted ? "Undone" : source.automatic ? source.label : "By you"}
          {!reverted && source.automatic && source.confidence !== null && (
            <span className="max-sm:hidden">, {source.confidence}% sure</span>
          )}
        </span>
      </div>
      {action && (
        <div
          className={cn(
            // Above the row's link, so it stays clickable.
            "relative z-10 col-start-4 row-start-2 -my-1 -mr-2 justify-self-end lg:col-start-7 lg:row-start-1 xl:col-start-8",
            action === "undo" &&
              "pointer-fine:opacity-0 pointer-fine:group-focus-within/event:opacity-100 pointer-fine:group-hover/event:opacity-100",
          )}
        >
          <TimelineEventAction
            eventId={item.id}
            action={action}
            label={`${item.application.companyName} ${title}`}
          />
        </div>
      )}
    </li>
  );
}
