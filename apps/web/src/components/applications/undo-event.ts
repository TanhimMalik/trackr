"use client";

import { toast } from "sonner";
import {
  restoreEventAction,
  undoEventAction,
  undoEventsAction,
} from "@/app/(app)/applications/actions";

/** Undoes an event and reports the outcome in a toast. */
export async function undoEvent(eventId: string): Promise<void> {
  const result = await undoEventAction(eventId);
  if (result.ok) {
    toast.success(result.message, {
      action: { label: "Redo", onClick: () => void restoreEvent(eventId) },
    });
  } else {
    toast.error(result.error);
  }
}

/** Brings back an undone event and reports the outcome in a toast. */
export async function restoreEvent(eventId: string): Promise<void> {
  const result = await restoreEventAction(eventId);
  if (result.ok) toast.success(result.message);
  else toast.error(result.error);
}

/** Undoes a change to several applications and reports the outcome in a toast. */
async function undoEvents(eventIds: string[]): Promise<void> {
  const result = await undoEventsAction(eventIds);
  if (result.ok) toast.success(result.message);
  else toast.error(result.error);
}

/** Toast options offering Undo, shown long enough to reach the button. */
export const undoOptions = (onClick: () => void) => ({
  action: { label: "Undo", onClick },
  duration: 8000,
});

/** Offers to undo the event a change just recorded. */
export const withUndo = (eventId: string | undefined) =>
  eventId ? undoOptions(() => void undoEvent(eventId)) : {};

/** The same for a change to several applications. */
export const withUndoAll = (eventIds: string[]) =>
  eventIds.length ? undoOptions(() => void undoEvents(eventIds)) : {};
