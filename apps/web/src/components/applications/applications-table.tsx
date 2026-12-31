"use client";

import {
  APPLICATION_SOURCE_LABELS,
  fitLabelFor,
  trackWindow,
  type ApplicationSource,
  type ApplicationTrack as Track,
} from "@trackr/domain";
import { ArrowDown, ArrowUp } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { useRef, useState } from "react";
import { DateText } from "@/components/date-text";
import { Checkbox } from "@/components/ui/checkbox";
import {
  filtersToSearchParams,
  type ApplicationFilters,
  type ApplicationSort,
} from "@/lib/applications/filters";
import { cn } from "@/lib/utils";
import { ApplicationRowActions } from "./application-row-actions";
import { ApplicationTrack, TrackAxis, TrackKey } from "./application-track";
import { BulkActions } from "./bulk-actions";
import { CompanyAvatar } from "./company-avatar";
import { LastNews } from "./last-news";
import type { ListItem } from "./list-items";
import { StageMenu } from "./stage-menu";

export type TableItem = ListItem & {
  appliedAt: Date | null;
  source: ApplicationSource | null;
  location: string | null;
  track: Track;
};

/**
 * Every row is its own grid with the same columns. Phones use two lines: who
 * it is, then the stage and the last news.
 */
const ROW =
  "grid grid-cols-[20px_minmax(0,1fr)_auto_28px] items-center gap-x-3 px-4 md:grid-cols-[16px_minmax(0,1fr)_9.25rem_3.75rem_6.5rem_1.75rem_28px] lg:grid-cols-[16px_16rem_minmax(0,1fr)_9.25rem_3.75rem_6.5rem_1.75rem_28px] xl:grid-cols-[16px_19rem_minmax(0,1fr)_9.25rem_3.75rem_6.5rem_1.75rem_28px] xl:gap-x-4 2xl:grid-cols-[16px_19rem_minmax(0,1fr)_9.25rem_3.75rem_6.5rem_7rem_9rem_1.75rem_28px]";

const FIT_TONE = {
  STRONG: "font-semibold",
  POSSIBLE: "font-medium",
  STRETCH: "font-medium text-muted-foreground",
};

function SortArrow({ ascending }: { ascending: boolean }) {
  const Icon = ascending ? ArrowUp : ArrowDown;
  return <Icon className="size-3.5" aria-hidden="true" />;
}

/** Dims the heading while its order loads. */
function HeadingLabel({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <span
      className={cn("inline-flex items-center gap-1", pending && "opacity-50")}
    >
      {children}
    </span>
  );
}

/** A column heading that sorts by its column. */
function SortHeading({
  sort,
  order,
  filters,
  className,
  children,
}: {
  /** The order a click asks for. */
  sort: ApplicationSort;
  /** How the table is ordered by this column now, if it is. */
  order: "ascending" | "descending" | "other" | null;
  filters: ApplicationFilters;
  className?: string;
  children: string;
}) {
  const params = filtersToSearchParams({ ...filters, sort });
  params.set("view", "table");
  return (
    <span
      role="columnheader"
      aria-sort={order ?? "none"}
      className={cn("max-md:hidden", className)}
    >
      <Link
        href={`/applications?${params}`}
        replace
        scroll={false}
        prefetch={false}
        className={cn(
          "inline-flex rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
          order && "text-foreground",
        )}
      >
        <HeadingLabel>
          {children}
          {order && <SortArrow ascending={order === "ascending"} />}
        </HeadingLabel>
      </Link>
    </span>
  );
}

/** Every matching application as a line through time, 36px each. */
export function ApplicationsTable({
  items,
  filters,
  now,
}: {
  items: TableItem[];
  filters: ApplicationFilters;
  now: Date;
}) {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    new Set(),
  );
  // Only what is on screen counts: a filter can hide a selected row.
  const selected = items.filter((item) => selectedIds.has(item.id));
  const window = trackWindow(
    now,
    items.map(({ track }) => track),
  );

  // Shift-click covers every row since the last one clicked.
  const lastClicked = useRef<string | null>(null);
  const shiftHeld = useRef(false);

  function toggle(id: string, on: boolean) {
    const rowOf = (rowId: string | null) =>
      items.findIndex((item) => item.id === rowId);
    const row = rowOf(id);
    const other = shiftHeld.current ? rowOf(lastClicked.current) : -1;
    const start = other === -1 ? row : other;
    const next = new Set(selectedIds);
    for (const item of items.slice(
      Math.min(start, row),
      Math.max(start, row) + 1,
    )) {
      if (on) next.add(item.id);
      else next.delete(item.id);
    }
    lastClicked.current = id;
    setSelectedIds(next);
  }

  const { sort } = filters;
  const heading = { filters };

  return (
    <div className="rounded-md bg-card">
      <div role="table" aria-label="Applications">
        <div role="rowgroup" className="sticky top-[53px] z-20">
          <div
            role="row"
            className={cn(
              ROW,
              "h-9 rounded-t-md border-b bg-card font-condensed text-xs font-medium text-muted-foreground",
            )}
          >
            <span role="columnheader" className="flex">
              <Checkbox
                id="select-all"
                checked={
                  selected.length === 0
                    ? false
                    : selected.length === items.length || "indeterminate"
                }
                onCheckedChange={(checked) =>
                  setSelectedIds(
                    new Set(checked === true ? items.map(({ id }) => id) : []),
                  )
                }
                aria-label="Select all"
              />
            </span>
            <label
              htmlFor="select-all"
              aria-hidden="true"
              className="md:hidden"
            >
              Select all
            </label>
            <SortHeading
              {...heading}
              sort="company"
              order={sort === "company" ? "ascending" : null}
            >
              Company
            </SortHeading>
            <span role="columnheader" className="h-full max-lg:hidden">
              <span className="sr-only">Timeline</span>
              <TrackAxis now={now} window={window} />
            </span>
            <SortHeading
              {...heading}
              sort="status"
              order={sort === "status" ? "other" : null}
            >
              Stage
            </SortHeading>
            <SortHeading
              {...heading}
              sort={sort === "newest" ? "oldest" : "newest"}
              order={
                sort === "newest"
                  ? "descending"
                  : sort === "oldest"
                    ? "ascending"
                    : null
              }
            >
              Applied
            </SortHeading>
            <SortHeading
              {...heading}
              sort="updated"
              order={sort === "updated" ? "descending" : null}
              className="text-right"
            >
              Last news
            </SortHeading>
            <span role="columnheader" className="max-2xl:hidden">
              Found through
            </span>
            <span role="columnheader" className="max-2xl:hidden">
              Location
            </span>
            <SortHeading
              {...heading}
              sort="fit"
              order={sort === "fit" ? "descending" : null}
              className="flex justify-end"
            >
              Fit
            </SortHeading>
            <span role="columnheader" className="max-md:hidden">
              <span className="sr-only">Actions</span>
            </span>
          </div>
        </div>

        <div role="rowgroup">
          {items.map((item) => (
            <div
              key={item.id}
              role="row"
              className={cn(
                ROW,
                "group/row relative min-h-9 border-b hover:bg-muted/60 has-data-[state=checked]:bg-accent/60 max-md:py-1.5",
              )}
            >
              <span role="cell" className="flex max-md:row-start-2">
                <Checkbox
                  checked={selectedIds.has(item.id)}
                  onClickCapture={(event) => {
                    shiftHeld.current = event.shiftKey;
                  }}
                  onCheckedChange={(checked) =>
                    toggle(item.id, checked === true)
                  }
                  aria-label={`Select ${item.companyName}, ${item.jobTitle}`}
                  className="z-10"
                />
              </span>
              <span
                role="cell"
                className="flex min-w-0 items-center gap-3 max-md:col-span-3 max-md:col-start-1 max-md:row-start-1"
              >
                <CompanyAvatar
                  name={item.companyName}
                  domain={item.companyDomain}
                  className="size-5 rounded-sm"
                />
                {/* Stretched over the row, below its own controls. */}
                <Link
                  href={`/applications/${item.id}`}
                  className="min-w-0 truncate outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                >
                  <span className="font-semibold">{item.companyName}</span>{" "}
                  <span className="font-condensed font-medium text-muted-foreground">
                    {item.jobTitle}
                  </span>
                </Link>
              </span>
              {/* Drawn above the row's link, so clicks have to pass through. */}
              <span
                role="cell"
                className="pointer-events-none h-full max-lg:hidden"
              >
                <ApplicationTrack
                  track={item.track}
                  next={item.nextInterviewAt}
                  now={now}
                  window={window}
                />
              </span>
              <span role="cell" className="flex max-md:row-start-2">
                <StageMenu
                  applicationId={item.id}
                  companyName={item.companyName}
                  status={item.status}
                  inRow
                  className="relative z-10"
                />
              </span>
              <span
                role="cell"
                className="font-condensed font-medium whitespace-nowrap text-muted-foreground max-md:hidden"
              >
                {item.appliedAt && <DateText date={item.appliedAt} />}
              </span>
              <span role="cell" className="text-right max-md:row-start-2">
                <LastNews news={item} now={now} />
              </span>
              <span
                role="cell"
                className="truncate font-condensed font-medium text-muted-foreground max-2xl:hidden"
              >
                {item.source && APPLICATION_SOURCE_LABELS[item.source]}
              </span>
              <span
                role="cell"
                className="truncate font-condensed font-medium text-muted-foreground max-2xl:hidden"
              >
                {item.location}
              </span>
              <span
                role="cell"
                className="text-right font-condensed tabular-nums max-md:row-start-2"
              >
                {item.fitScore !== null && (
                  <span className={FIT_TONE[fitLabelFor(item.fitScore)]}>
                    <span className="sr-only">Fit </span>
                    {item.fitScore}
                  </span>
                )}
              </span>
              <span
                role="cell"
                className="flex max-md:col-start-4 max-md:row-start-1"
              >
                <ApplicationRowActions
                  applicationId={item.id}
                  status={item.status}
                  defaults={item.defaults}
                  className="z-10"
                />
              </span>
            </div>
          ))}
        </div>
      </div>
      <TrackKey className="px-4 py-2.5 max-lg:hidden" />
      {selected.length > 0 && (
        <BulkActions
          selected={selected}
          onDone={() => {
            setSelectedIds(new Set());
            // The bar goes away with whatever was focused in it.
            setTimeout(() =>
              document
                .getElementById("select-all")
                ?.focus({ preventScroll: true }),
            );
          }}
        />
      )}
    </div>
  );
}
