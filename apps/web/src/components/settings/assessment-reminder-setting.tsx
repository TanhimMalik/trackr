"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { setAssessmentRemindersAction } from "@/app/(app)/settings/actions";
import { SettingRow } from "@/components/forms/setting-row";
import { Switch } from "@/components/ui/switch";

/** Turns the emails before an assessment is due on or off. Saves on change. */
export function AssessmentReminderSetting({
  initial,
  email,
}: {
  initial: boolean;
  email: string;
}) {
  const id = useId();
  const [enabled, setEnabled] = useState(initial);
  const [pending, startSaving] = useTransition();

  function save(next: boolean) {
    setEnabled(next);
    startSaving(async () => {
      const result = await setAssessmentRemindersAction(next);
      if (result.ok) {
        toast.success(result.message);
      } else {
        setEnabled(!next);
        toast.error(result.error);
      }
    });
  }

  return (
    <SettingRow
      label="Email me before one is due"
      htmlFor={id}
      description={
        <>
          The day before, and again 3 hours before when the exact time is known.
          Sent to <span className="[overflow-wrap:anywhere]">{email}</span>.
        </>
      }
    >
      <Switch
        id={id}
        checked={enabled}
        disabled={pending}
        onCheckedChange={save}
      />
    </SettingRow>
  );
}
