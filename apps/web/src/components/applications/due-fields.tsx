"use client";

import type { Due } from "@trackr/domain";
import { useState } from "react";
import { FormField } from "@/components/forms/form-field";
import { Input } from "@/components/ui/input";
import {
  localDateTimeInputValue,
  localDateTimeToIso,
} from "@/lib/applications/details-input";

/** What the date and time inputs show for a due date, in local time. */
function inputValues(due: Due | null) {
  if (!due) return { day: "", time: "" };
  if (due.kind === "day") return { day: due.on, time: "" };
  const [day = "", time = ""] = localDateTimeInputValue(new Date(due.at)).split(
    "T",
  );
  // One counted from the email's arrival has no exact time.
  return { day, time: due.kind === "time" ? time : "" };
}

/** The day an assessment is due, with a time when there is one. */
export function DueFields({
  due = null,
  error,
  hint,
}: {
  due?: Due | null;
  error?: string;
  hint?: string;
}) {
  const initial = inputValues(due);
  const [day, setDay] = useState(initial.day);
  return (
    <>
      <FormField label="Due date" error={error} hint={hint}>
        {(control) => (
          <Input
            {...control}
            type="date"
            name="dueOn"
            value={day}
            onChange={(event) => setDay(event.target.value)}
          />
        )}
      </FormField>
      <FormField label="Time (optional)" hint="In your time zone.">
        {(control) => (
          <Input
            {...control}
            type="time"
            name="dueTime"
            defaultValue={initial.time}
            disabled={!day}
          />
        )}
      </FormField>
    </>
  );
}

/** Turns a typed day and time into one moment, in the browser's time zone. */
export function prepareDue(formData: FormData) {
  const day = formData.get("dueOn") as string | null;
  const time = formData.get("dueTime") as string | null;
  formData.delete("dueTime");
  const at = day && time ? localDateTimeToIso(`${day}T${time}`) : undefined;
  if (at) formData.set("dueAt", at);
}
