"use client";

import type { Due } from "@trackr/domain";
import { useMounted } from "@/hooks/use-mounted";
import { formatShortDate } from "@/lib/format";
import { dueIn } from "@/lib/overview";
import { DateText, DateTimeText } from "./date-text";

/** How soon something is due, or how late, by the viewer's own calendar. */
export function DueIn({ due, now }: { due: Due; now: Date }) {
  const mounted = useMounted();
  return (
    <span suppressHydrationWarning>
      {dueIn(due, now, mounted ? undefined : "UTC")}
    </span>
  );
}

/** When something is due, as exactly as it is known. */
export function DueDate({ due }: { due: Due }) {
  if (due.kind === "time") {
    return <DateTimeText date={new Date(due.at)} withZone />;
  }
  if (due.kind === "counted") return <DateText date={new Date(due.at)} />;
  // A calendar day is the same day everywhere.
  return (
    <time dateTime={due.on}>
      {formatShortDate(new Date(due.on), { timeZone: "UTC" })}
    </time>
  );
}
