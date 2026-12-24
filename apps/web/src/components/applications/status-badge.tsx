import {
  APPLICATION_STATUS_LABELS,
  type ApplicationStatus,
} from "@trackr/domain";
import { cn } from "@/lib/utils";
import { STATUS_LINE } from "./status-line";

const NO_LINE = "size-[7px] rounded-full border-[1.5px] border-status-neutral";
const CLOSED = "h-[11px] w-[3px] bg-status-neutral";

/** A short piece of the application's line, as thick as its status. */
export function StatusMark({
  status,
  className,
}: {
  status: ApplicationStatus;
  className?: string;
}) {
  const line = STATUS_LINE[status];
  const closed = status === "REJECTED" || status === "WITHDRAWN";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-3 w-3.5 shrink-0 items-center justify-center",
        className,
      )}
    >
      <span className={line ? cn("w-full", line) : closed ? CLOSED : NO_LINE} />
    </span>
  );
}

/** A status label with its mark. The label, not the mark, carries the meaning. */
export function StatusBadge({
  status,
  className,
}: {
  status: ApplicationStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-condensed font-semibold whitespace-nowrap",
        className,
      )}
    >
      <StatusMark status={status} />
      {APPLICATION_STATUS_LABELS[status]}
    </span>
  );
}
