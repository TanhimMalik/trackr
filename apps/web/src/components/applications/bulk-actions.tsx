"use client";

import {
  APPLICATION_STATUS_LABELS,
  type ApplicationStatus,
} from "@trackr/domain";
import { ChevronDown, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  changeStatusesAction,
  deleteApplicationsAction,
} from "@/app/(app)/applications/actions";
import { ConfirmDeleteDialog } from "@/components/forms/confirm-delete-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SELECTABLE_STATUSES } from "@/lib/applications/input";
import { StatusMark } from "./status-badge";
import { withUndoAll } from "./undo-event";

/** "Ramp, Stripe and 4 others" */
function nameList(names: string[]): string {
  const shown = names.length > 3 ? names.slice(0, 2) : names;
  const rest = names.length - shown.length;
  const parts = rest ? [...shown, `${rest} others`] : shown;
  return new Intl.ListFormat("en-US").format(parts);
}

/** What can be done to every selected row, above the bottom edge. */
export function BulkActions({
  selected,
  onDone,
}: {
  selected: { id: string; companyName: string }[];
  /** Clears the selection. */
  onDone: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [moving, startMove] = useTransition();
  const ids = selected.map(({ id }) => id);
  const one = selected.length === 1;

  function moveTo(status: ApplicationStatus) {
    startMove(async () => {
      const result = await changeStatusesAction(ids, status);
      if (result.ok) {
        toast.success(result.message, withUndoAll(result.eventIds));
        onDone();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <div
      role="region"
      aria-label="Selected applications"
      className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex w-fit items-center gap-2 rounded-md bg-popover py-2 pr-2 pl-4 shadow-lg ring-1 ring-foreground/10 md:bottom-6"
    >
      <p
        className="mr-1 font-semibold whitespace-nowrap tabular-nums"
        aria-live="polite"
      >
        {selected.length} selected
      </p>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" disabled={moving}>
            {moving ? "Moving…" : "Change stage"}
            <ChevronDown className="text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-44">
          {SELECTABLE_STATUSES.map((status) => (
            <DropdownMenuItem key={status} onSelect={() => moveTo(status)}>
              <StatusMark status={status} />
              {APPLICATION_STATUS_LABELS[status]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        variant="destructive"
        disabled={moving}
        onClick={() => setConfirming(true)}
      >
        Delete
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Clear selection"
        onClick={onDone}
      >
        <X />
      </Button>
      <ConfirmDeleteDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={
          one
            ? "Delete this application?"
            : `Delete ${selected.length} applications?`
        }
        description={`${nameList(selected.map(({ companyName }) => companyName))} and ${one ? "its" : "their"} full history will be permanently deleted.`}
        onConfirm={async () => {
          const result = await deleteApplicationsAction(ids);
          if (result?.ok) onDone();
          return result;
        }}
      />
    </div>
  );
}
