import type {
  ApplicationTrack as Track,
  TrackMark,
  TrackWindow,
} from "@trackr/domain";
import { DateText } from "@/components/date-text";
import { cn } from "@/lib/utils";
import { STATUS_LINE } from "./status-line";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Marks are cut out of the line with a border in the panel's color.
const MARK: Record<TrackMark["kind"], string> = {
  automatic: "size-[11px] rounded-full border-2 border-card bg-foreground",
  manual:
    "size-[11px] rounded-full border-2 border-card bg-card shadow-[inset_0_0_0_2px_var(--status-interview)]",
  offer: "size-[15px] rounded-full border-2 border-card bg-status-offer",
  closed: "h-[15px] w-[3px] bg-status-neutral",
};

const percentIn = ({ start, end }: TrackWindow, date: Date) =>
  ((date.getTime() - start.getTime()) / (end.getTime() - start.getTime())) *
  100;

/**
 * Whole weeks before now that fit in the window, latest first. Every second
 * one is dated, or fewer when the window is long.
 */
function weeksBefore(
  now: Date,
  window: TrackWindow,
): { date: Date; dated: boolean }[] {
  const count = Math.floor((now.getTime() - window.start.getTime()) / WEEK_MS);
  const step = Math.max(2, Math.ceil(count / 4));
  return Array.from({ length: count }, (_, index) => ({
    date: new Date(now.getTime() - (index + 1) * WEEK_MS),
    dated: (index + 1) % step === 0,
  }));
}

/**
 * One application's line. It only draws what the row already says in words
 * (stage and last news), so it is hidden from screen readers. A line that
 * starts before the window runs off its left edge, without a mark.
 */
export function ApplicationTrack({
  track,
  next,
  now,
  window,
  className,
}: {
  track: Track;
  /** The next interview, if one is scheduled. */
  next?: Date | null;
  now: Date;
  window: TrackWindow;
  className?: string;
}) {
  const at = (date: Date) => Math.max(0, percentIn(window, date));
  const today = percentIn(window, now);
  const upcoming = next && next > now ? Math.min(98, at(next)) : null;

  return (
    <div
      aria-hidden="true"
      className={cn("relative h-full overflow-x-clip", className)}
    >
      {weeksBefore(now, window)
        .filter(({ dated }, _, { length }) => dated || length <= 12)
        .map(({ date }) => (
          <span
            key={date.getTime()}
            className="absolute inset-y-0 border-l border-border/70"
            style={{ left: `${percentIn(window, date)}%` }}
          />
        ))}
      {track.spans
        .filter((span) => span.end > window.start)
        .map((span) => (
          <span
            key={span.start.getTime()}
            className={cn(
              "absolute top-1/2 -translate-y-1/2",
              STATUS_LINE[span.status],
            )}
            style={{
              left: `${at(span.start)}%`,
              width: `${at(span.end) - at(span.start)}%`,
            }}
          />
        ))}
      <span
        className="absolute -top-px bottom-0 -ml-px w-0.5 bg-now"
        style={{ left: `${today}%` }}
      />
      {track.marks
        .filter((mark) => mark.at > window.start)
        .map((mark) => (
          <span
            key={mark.at.getTime()}
            className={cn("absolute top-1/2 -translate-1/2", MARK[mark.kind])}
            style={{ left: `${at(mark.at)}%` }}
          />
        ))}
      {upcoming !== null && (
        <>
          <span
            className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-now"
            style={{ left: `${today}%`, width: `${upcoming - today}%` }}
          />
          <span
            className="absolute top-1/2 size-[11px] -translate-1/2 rotate-45 border-2 border-card bg-now"
            style={{ left: `${upcoming}%` }}
          />
        </>
      )}
    </div>
  );
}

/** The dates above a set of tracks, and today. Phones only have room for today. */
export function TrackAxis({
  now,
  window,
  className,
}: {
  now: Date;
  window: TrackWindow;
  className?: string;
}) {
  const label = "absolute top-1/2 -translate-1/2 whitespace-nowrap";
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative h-full overflow-x-clip font-condensed text-xs font-medium text-muted-foreground",
        className,
      )}
    >
      {weeksBefore(now, window)
        .filter(({ dated }) => dated)
        .map(({ date }) => (
          <DateText
            key={date.getTime()}
            date={date}
            className={cn(label, "max-md:hidden")}
            style={{ left: `${percentIn(window, date)}%` }}
          />
        ))}
      <span
        className={cn(label, "font-semibold text-now")}
        style={{ left: `${percentIn(window, now)}%` }}
      >
        Today
      </span>
    </div>
  );
}

/** Filled: Callback recorded it. Hollow: you did. */
export function EventDot({ automatic }: { automatic: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block shrink-0",
        MARK[automatic ? "automatic" : "manual"],
      )}
    />
  );
}

/** What the marks mean. Shown once on a page that draws tracks. */
export function TrackKey({ className }: { className?: string }) {
  return (
    <ul
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1 font-condensed text-xs font-medium text-muted-foreground [&>li]:flex [&>li]:items-center [&>li]:gap-1.5",
        className,
      )}
    >
      <li>
        <EventDot automatic />
        Recorded by Callback
      </li>
      <li>
        <EventDot automatic={false} />
        Added by you
      </li>
      <li>
        <span
          aria-hidden="true"
          className="inline-block size-[7px] shrink-0 rotate-45 bg-now"
        />
        Interview coming up
      </li>
    </ul>
  );
}
