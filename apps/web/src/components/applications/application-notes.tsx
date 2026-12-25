"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updateNotesAction } from "@/app/(app)/applications/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DetailSection } from "./detail-section";

/** The person's own notes, edited where they are read. */
export function ApplicationNotes({
  applicationId,
  notes,
}: {
  applicationId: string;
  notes: string | null;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const editing = draft !== null;

  function save() {
    startSave(async () => {
      const result = await updateNotesAction(applicationId, draft ?? "");
      if (result?.ok) {
        toast.success(result.message);
        setDraft(null);
      } else {
        toast.error(
          result?.fieldErrors?.notes ??
            result?.error ??
            "Couldn't save the notes. Try again.",
        );
      }
    });
  }

  return (
    <DetailSection
      id="notes"
      title="Notes"
      action={
        !editing && (
          <Button
            variant="ghost"
            size="sm"
            className="-mr-2.5"
            aria-label={notes ? "Edit notes" : undefined}
            onClick={() => setDraft(notes ?? "")}
          >
            {notes ? "Edit" : "Add notes"}
          </Button>
        )
      }
    >
      {editing ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          className="flex flex-col gap-2"
        >
          <Textarea
            aria-labelledby="notes-heading"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={10_000}
            rows={4}
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDraft(null)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving…" : "Save notes"}
            </Button>
          </div>
        </form>
      ) : (
        notes && <p className="break-words whitespace-pre-wrap">{notes}</p>
      )}
    </DetailSection>
  );
}
