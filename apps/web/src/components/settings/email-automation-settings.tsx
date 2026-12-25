"use client";

import type { AutomationSettings } from "@trackr/domain";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { setEmailAutomationAction } from "@/app/(app)/settings/actions";
import { SettingRow } from "@/components/forms/setting-row";
import { Switch } from "@/components/ui/switch";

/** How much Callback may change on its own from email. Saves on change. */
export function EmailAutomationSettings({
  initial,
}: {
  initial: AutomationSettings;
}) {
  const autoId = useId();
  const askId = useId();
  const [settings, setSettings] = useState(initial);
  const [pending, startSaving] = useTransition();

  function save(next: AutomationSettings) {
    const previous = settings;
    setSettings(next);
    startSaving(async () => {
      const result = await setEmailAutomationAction(next);
      if (result.ok) toast.success(result.message);
      else {
        setSettings(previous);
        toast.error(result.error);
      }
    });
  }

  return (
    <>
      <SettingRow
        label="Update applications automatically"
        htmlFor={autoId}
        description="Clear confirmations, interview invites and rejections update the matching application, and you can undo any of them. Off: every update waits in Review."
      >
        <Switch
          id={autoId}
          checked={settings.autoUpdateEnabled}
          disabled={pending}
          onCheckedChange={(autoUpdateEnabled) =>
            save({ ...settings, autoUpdateEnabled })
          }
        />
      </SettingRow>
      <SettingRow
        label="Ask before less certain updates"
        htmlFor={askId}
        description="Only near-certain updates are applied on their own; the rest are asked about first."
      >
        <Switch
          id={askId}
          checked={
            settings.autoUpdateEnabled && settings.askBeforeMediumConfidence
          }
          disabled={pending || !settings.autoUpdateEnabled}
          onCheckedChange={(askBeforeMediumConfidence) =>
            save({ ...settings, askBeforeMediumConfidence })
          }
        />
      </SettingRow>
    </>
  );
}
