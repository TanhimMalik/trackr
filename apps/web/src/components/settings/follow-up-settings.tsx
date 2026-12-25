"use client";

import {
  FOLLOW_UP_AFTER_DAY_OPTIONS,
  INTERVIEW_FOLLOW_UP_AFTER_DAYS,
} from "@trackr/domain";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { updateFollowUpSettingsAction } from "@/app/(app)/settings/actions";
import { SettingRow } from "@/components/forms/setting-row";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { FollowUpSettings as Settings } from "@/server/services/settings";

/** Turns follow-up reminders on or off and sets how long to wait. Saves on change. */
export function FollowUpSettings({ initial }: { initial: Settings }) {
  const switchId = useId();
  const daysId = useId();
  const [settings, setSettings] = useState(initial);
  const [pending, startSaving] = useTransition();

  function save(next: Settings) {
    const previous = settings;
    setSettings(next);
    startSaving(async () => {
      const result = await updateFollowUpSettingsAction(next);
      if (result.ok) {
        toast.success(result.message);
      } else {
        setSettings(previous);
        toast.error(result.error);
      }
    });
  }

  return (
    <>
      <SettingRow
        label="Remind me to follow up"
        htmlFor={switchId}
        description={`Applications with no reply, and interviews with no news ${INTERVIEW_FOLLOW_UP_AFTER_DAYS} days later. Callback never emails anyone for you.`}
      >
        <Switch
          id={switchId}
          checked={settings.enabled}
          disabled={pending}
          onCheckedChange={(enabled) => save({ ...settings, enabled })}
        />
      </SettingRow>
      <SettingRow label="Wait after applying" htmlFor={daysId}>
        <Select
          value={String(settings.afterDays)}
          disabled={pending || !settings.enabled}
          onValueChange={(value) =>
            save({ ...settings, afterDays: Number(value) })
          }
        >
          <SelectTrigger id={daysId} className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FOLLOW_UP_AFTER_DAY_OPTIONS.map((days) => (
              <SelectItem key={days} value={String(days)}>
                {days} days
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
    </>
  );
}
