"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { setAutoTrackAction } from "@/app/(app)/settings/actions";
import { SettingRow } from "@/components/forms/setting-row";
import { Switch } from "@/components/ui/switch";

/** Whether the extension records applications on supported job sites by itself. Saves on change. */
export function AutoTrackSetting({ initial }: { initial: boolean }) {
  const id = useId();
  const [enabled, setEnabled] = useState(initial);
  const [pending, startSaving] = useTransition();

  function save(next: boolean) {
    setEnabled(next);
    startSaving(async () => {
      const result = await setAutoTrackAction(next);
      if (result.ok) toast.success(result.message);
      else {
        setEnabled(!next);
        toast.error(result.error);
      }
    });
  }

  return (
    <SettingRow
      label="Track applications automatically"
      htmlFor={id}
      description="On Greenhouse, Lever and Ashby, the extension adds an application when you submit it. Turn this off to add jobs only from its popup."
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
