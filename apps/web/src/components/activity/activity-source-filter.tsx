"use client";

import { useRouter } from "next/navigation";
import { EventDot } from "@/components/applications/application-track";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  ACTIVITY_SOURCE_LABELS,
  ACTIVITY_SOURCES,
  activityHref,
  type ActivitySource,
} from "@/lib/activity/activity";

/** All activity, what Callback recorded, or what you did. Changing it starts from the newest again. */
export function ActivitySourceFilter({ source }: { source: ActivitySource }) {
  const router = useRouter();

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      spacing={0}
      value={source}
      onValueChange={(next) => {
        if (next && next !== source) {
          router.replace(activityHref({ source: next as ActivitySource }));
        }
      }}
      aria-label="Show"
    >
      {ACTIVITY_SOURCES.map((value) => (
        <ToggleGroupItem key={value} value={value}>
          {/* The dots every row starts with, so this is also their key. */}
          {value !== "all" && <EventDot automatic={value === "automatic"} />}
          {ACTIVITY_SOURCE_LABELS[value]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
