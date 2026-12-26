"use client";

import { useEffect } from "react";
import { saveTimeZoneAction } from "@/app/(app)/settings/actions";

/** Keeps the time zone reminder emails use the same as this device's. */
export function TimeZone({ saved }: { saved: string }) {
  useEffect(() => {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    if (timeZone !== saved) void saveTimeZoneAction(timeZone);
  }, [saved]);
  return null;
}
