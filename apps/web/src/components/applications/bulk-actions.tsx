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
  setResumesAction,
} from "@/app/(app)/applications/actions";
import { ConfirmDeleteDialog } from "@/components/forms/confirm-delete-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SELECTABLE_STATUSES } from "@/lib/applications/input";
import type { ResumeChange } from "@/server/services/applications";
import { useResumes } from "./resumes-context";
import { StatusMark } from "./status-badge";
import { undoOptions, withUndoAll } from "./undo-event";

/** "Ramp, Stripe and 4 others" */
function nameList(names: string[]): string {
  const shown = names.length > 3 ? names.slice(0, 2) : names;
  const rest = names.length - shown.length;
  const parts = rest ? [...shown, `${rest} others`] : shown;
  return new Intl.ListFormat("en-US").format(parts);
}

async function undoResumes(previous: ResumeChange[]) {
  const result = await setResumesAction(previous);
  if (result.ok) toast.success("Undone.");
  else toast.error(result.error);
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
  const [setting, startSetting] = useTransition();
  const resumes = useResumes();
  const busy = moving || setting;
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

  function setResume(resumeVersionId: string | null) {
    startSetting(async () => {
      const result = await setResumesAction(
        ids.map((applicationId) => ({ applicationId, resumeVersionId })),
      );
      if (result.ok) {
        toast.success(
          result.message,
          undoOptions(() => void undoResumes(result.previous)),
        );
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
      className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex w-fit items-center gap-2 rounded-md bg-popover py-2 pr-2 pl-4 shadow-lg ring-1 ring-foreground/10 max-sm:mx-4 max-sm:w-auto max-sm:flex-wrap max-sm:pl-2 md:bottom-6"
    >
      <p
        // Phones give the count and Clear a row of their own.
        className="mr-1 font-semibold whitespace-nowrap tabular-nums max-sm:-order-1 max-sm:w-[calc(100%-3rem)] max-sm:pl-2"
        aria-live="polite"
      >
        {selected.length} selected
      </p>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" disabled={busy} className="max-sm:grow">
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
      {resumes.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" disabled={busy} className="max-sm:grow">
              {setting ? "Setting…" : "Set resume"}
              <ChevronDown className="text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-52">
            {resumes.map(({ id, name }) => (
              <DropdownMenuItem key={id} onSelect={() => setResume(id)}>
                {name}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setResume(null)}>
              Not recorded
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Button
        variant="destructive"
        disabled={busy}
        className="max-sm:grow"
        onClick={() => setConfirming(true)}
      >
        Delete
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Clear selection"
        className="max-sm:-order-1"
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
