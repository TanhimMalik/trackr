"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { logActivityAction } from "@/app/(app)/applications/detail-actions";
import { withUndo } from "@/components/applications/undo-event";
import { Button } from "@/components/ui/button";

/** Records that a follow-up was sent just now. It doesn't send one. */
export function LogFollowUpButton({
  applicationId,
  companyName,
}: {
  applicationId: string;
  companyName: string;
}) {
  const [pending, startTransition] = useTransition();

  function log() {
    const formData = new FormData();
    formData.set("type", "FOLLOW_UP_SENT");
    formData.set("occurredAt", new Date().toISOString());
    startTransition(async () => {
      const result = await logActivityAction(applicationId, null, formData);
      if (result?.ok) {
        toast.success(
          `Logged your follow-up with ${companyName}.`,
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
      onClick={log}
      aria-label={`Log follow-up with ${companyName}`}
    >
      {pending ? "Logging…" : "Log follow-up"}
    </Button>
  );
}
