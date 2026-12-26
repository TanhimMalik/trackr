"use client";

import type { Due } from "@trackr/domain";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  completeAssessmentAction,
  setAssessmentDueAction,
} from "@/app/(app)/applications/detail-actions";
import { DialogForm, FormDialog } from "@/components/forms/form-dialog";
import { useFormAction } from "@/components/forms/use-form-action";
import { Button } from "@/components/ui/button";
import { DueFields, prepareDue } from "./due-fields";
import { withUndo } from "./undo-event";

/** Records that an assessment is finished. The stage stays as it is. */
export function AssessmentDoneButton({
  applicationId,
  companyName,
}: {
  applicationId: string;
  companyName: string;
}) {
  const [pending, startTransition] = useTransition();

  function complete() {
    startTransition(async () => {
      const result = await completeAssessmentAction(applicationId);
      if (result?.ok) {
        toast.success(
          `Marked ${companyName}’s assessment done.`,
          withUndo(result.eventId),
        );
      } else {
        toast.error(result?.error ?? "Something went wrong. Try again.");
      }
    });
  }

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={complete}
      aria-label={`Mark ${companyName}’s assessment done`}
    >
      {pending ? "Marking…" : "Mark done"}
    </Button>
  );
}

/** Adds the date an email didn't give, or corrects the one it did. */
export function AssessmentDueButton({
  eventId,
  companyName,
  due,
}: {
  eventId: string;
  companyName: string;
  due: Due | null;
}) {
  const [open, setOpen] = useState(false);
  const label = due ? "Change date" : "Add date";
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label={`${label} for ${companyName}’s assessment`}
      >
        {label}
      </Button>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Assessment due date"
        description={`When ${companyName} needs it by. Emails won’t change a date you set.`}
      >
        <DueForm eventId={eventId} due={due} onClose={() => setOpen(false)} />
      </FormDialog>
    </>
  );
}

function DueForm({
  eventId,
  due,
  onClose,
}: {
  eventId: string;
  due: Due | null;
  onClose: () => void;
}) {
  const { onSubmit, pending, errors, formError } = useFormAction(
    setAssessmentDueAction.bind(null, eventId),
    {
      onSuccess: ({ message }) => {
        toast.success(message);
        onClose();
      },
      prepare: prepareDue,
    },
  );
  return (
    <DialogForm
      onSubmit={onSubmit}
      onCancel={onClose}
      submitLabel="Save"
      pendingLabel="Saving…"
      pending={pending}
      formError={formError}
    >
      <DueFields
        due={due}
        error={errors.on}
        hint={due ? "Clear it if there isn’t one." : undefined}
      />
    </DialogForm>
  );
}
