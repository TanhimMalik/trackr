"use server";

import {
  APPLICATION_STATUS_LABELS,
  type ApplicationStatus,
} from "@trackr/domain";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z, ZodError } from "zod";
import { applicationFormValues } from "@/lib/applications/form-data";
import {
  createApplicationSchema,
  updateApplicationSchema,
} from "@/lib/applications/input";
import { firstErrorPerField } from "@/lib/forms";
import { requireUser } from "@/server/auth/session";
import {
  changeApplicationStatus,
  changeApplicationStatuses,
  countApplications,
  createApplication,
  deleteApplication,
  deleteApplications,
  listApplicationSummaries,
  setApplicationResumes,
  updateApplication,
  type ApplicationSummary,
  type ResumeChange,
} from "@/server/services/applications";
import { DEMO_APPLICATION_LIMIT } from "@/server/services/demo-workspace";
import { LastEventError, NotFoundError } from "@/server/services/errors";
import { scoreApplicationQuietly } from "@/server/services/fit";
import {
  restoreEvent,
  revertEvent,
  revertStatusChanges,
  type EventChange,
} from "@/server/services/events";

export type ApplicationFormState =
  | {
      ok: true;
      message: string;
      /** The event a status change recorded, so it can be undone. */
      eventId?: string;
    }
  | { ok: false; error?: string; fieldErrors?: Record<string, string> }
  | null;

// Applications appear across the app (list, board, detail, overview).
function revalidateApplications() {
  revalidatePath("/", "layout");
}

function failure(
  error: unknown,
  notFoundMessage: string,
): ApplicationFormState {
  if (error instanceof ZodError) {
    return { ok: false, fieldErrors: firstErrorPerField(error) };
  }
  if (error instanceof NotFoundError) {
    return { ok: false, error: notFoundMessage };
  }
  console.error("application_action_failed", {
    error: error instanceof Error ? error.name : "unknown",
  });
  return { ok: false, error: "Something went wrong. Try again." };
}

export async function createApplicationAction(
  _state: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const user = await requireUser();
  const parsed = createApplicationSchema.safeParse(
    applicationFormValues(formData),
  );
  if (!parsed.success) return failure(parsed.error, "");
  if (
    user.isDemo &&
    (await countApplications(user.id)) >= DEMO_APPLICATION_LIMIT
  ) {
    return {
      ok: false,
      error: `Demo workspaces hold up to ${DEMO_APPLICATION_LIMIT} applications.`,
    };
  }
  try {
    const application = await createApplication(user.id, parsed.data);
    if (application.jobDescription && !user.isDemo) {
      after(() => scoreApplicationQuietly(user.id, application.id));
    }
    revalidateApplications();
    return { ok: true, message: `Added ${application.companyName}.` };
  } catch (error) {
    return failure(error, "That resume no longer exists.");
  }
}

export async function updateApplicationAction(
  applicationId: string,
  _state: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const user = await requireUser();
  // The edit schema ignores create-only fields such as status.
  const parsed = updateApplicationSchema.safeParse(
    applicationFormValues(formData),
  );
  if (!parsed.success) return failure(parsed.error, "");
  try {
    const application = await updateApplication(
      user.id,
      applicationId,
      parsed.data,
    );
    // A new description cleared the old score.
    if (application.jobDescription && !application.fit && !user.isDemo) {
      after(() => scoreApplicationQuietly(user.id, application.id));
    }
    revalidateApplications();
    return { ok: true, message: `Saved ${application.companyName}.` };
  } catch (error) {
    return failure(error, "This application no longer exists.");
  }
}

export async function deleteApplicationAction(
  applicationId: string,
): Promise<ApplicationFormState> {
  const user = await requireUser();
  try {
    await deleteApplication(user.id, applicationId);
    revalidateApplications();
    return { ok: true, message: "Application deleted." };
  } catch (error) {
    return failure(error, "This application was already deleted.");
  }
}

/** Records a manual status change, for example from dragging a board card. */
export async function changeApplicationStatusAction(
  applicationId: string,
  status: ApplicationStatus,
): Promise<ApplicationFormState> {
  const user = await requireUser();
  try {
    const result = await changeApplicationStatus(
      user.id,
      applicationId,
      status,
    );
    revalidateApplications();
    return {
      ok: true,
      message: result
        ? `Moved to ${APPLICATION_STATUS_LABELS[result.status]}.`
        : `Already in ${APPLICATION_STATUS_LABELS[status]}.`,
      eventId: result?.event.id,
    };
  } catch (error) {
    return failure(error, "This application no longer exists.");
  }
}

/** Saves the notes on their own, without the rest of the edit form. */
export async function updateNotesAction(
  applicationId: string,
  notes: string,
): Promise<ApplicationFormState> {
  const user = await requireUser();
  try {
    await updateApplication(user.id, applicationId, { notes });
    revalidateApplications();
    return { ok: true, message: "Notes saved." };
  } catch (error) {
    return failure(error, "This application no longer exists.");
  }
}

// Keeps one request's work bounded.
const MAX_SELECTED = 500;
const selectionSchema = z.array(z.string()).min(1).max(MAX_SELECTED);
const TOO_MANY = `Select up to ${MAX_SELECTED} applications at a time.`;

const applicationCount = (count: number) =>
  `${count} ${count === 1 ? "application" : "applications"}`;

export type BulkChangeState =
  | {
      ok: true;
      message: string;
      /** The events recorded, so the whole change can be undone. */
      eventIds: string[];
    }
  | { ok: false; error: string };

/** Moves every selected application to a stage. */
export async function changeStatusesAction(
  applicationIds: string[],
  status: ApplicationStatus,
): Promise<BulkChangeState> {
  const user = await requireUser();
  const selection = selectionSchema.safeParse(applicationIds);
  if (!selection.success) return { ok: false, error: TOO_MANY };
  try {
    const eventIds = await changeApplicationStatuses(
      user.id,
      selection.data,
      status,
    );
    revalidateApplications();
    const stage = APPLICATION_STATUS_LABELS[status];
    return {
      ok: true,
      message: eventIds.length
        ? `Moved ${applicationCount(eventIds.length)} to ${stage}.`
        : `Already in ${stage}.`,
      eventIds,
    };
  } catch (error) {
    console.error("bulk_status_change_failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return { ok: false, error: "Nothing was moved. Try again." };
  }
}

/** Undoes a stage change made to several applications at once. */
export async function undoEventsAction(
  eventIds: string[],
): Promise<EventChangeState> {
  const user = await requireUser();
  const selection = selectionSchema.safeParse(eventIds);
  if (!selection.success) return { ok: false, error: TOO_MANY };
  try {
    const undone = await revertStatusChanges(user.id, selection.data);
    revalidateApplications();
    return {
      ok: true,
      message: `Undone for ${applicationCount(undone)}.`,
    };
  } catch (error) {
    console.error("bulk_undo_failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return { ok: false, error: "Nothing was undone. Try again." };
  }
}

const resumeChangesSchema = z
  .array(
    z.object({
      applicationId: z.uuid(),
      resumeVersionId: z.uuid().nullable(),
    }),
  )
  .min(1)
  .max(MAX_SELECTED);

/** Records which resume each selected application was sent with. */
export async function setResumesAction(changes: ResumeChange[]): Promise<
  | {
      ok: true;
      message: string;
      /** What they had before; passing it back undoes the change. */
      previous: ResumeChange[];
    }
  | { ok: false; error: string }
> {
  const user = await requireUser();
  const parsed = resumeChangesSchema.safeParse(changes);
  if (!parsed.success) return { ok: false, error: TOO_MANY };
  try {
    const previous = await setApplicationResumes(user.id, parsed.data);
    revalidateApplications();
    return {
      ok: true,
      message: `Resume changed on ${applicationCount(previous.length)}.`,
      previous,
    };
  } catch (error) {
    if (error instanceof NotFoundError) {
      return { ok: false, error: "That resume no longer exists." };
    }
    console.error("bulk_resume_change_failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return { ok: false, error: "Nothing was changed. Try again." };
  }
}

/** Deletes every selected application with its history. */
export async function deleteApplicationsAction(
  applicationIds: string[],
): Promise<ApplicationFormState> {
  const user = await requireUser();
  const selection = selectionSchema.safeParse(applicationIds);
  if (!selection.success) return { ok: false, error: TOO_MANY };
  try {
    const deleted = await deleteApplications(user.id, selection.data);
    revalidateApplications();
    return { ok: true, message: `Deleted ${applicationCount(deleted)}.` };
  } catch (error) {
    return failure(error, "These applications were already deleted.");
  }
}

/** The signed-in user's applications in brief, for the command palette. */
export async function listApplicationSummariesAction(): Promise<
  ApplicationSummary[]
> {
  const user = await requireUser();
  return listApplicationSummaries(user.id);
}

export type EventChangeState =
  { ok: true; message: string } | { ok: false; error: string };

const statusLabel = (change: EventChange) =>
  APPLICATION_STATUS_LABELS[change.status];

async function changeEvent(
  eventId: string,
  change: (userId: string, eventId: string) => Promise<EventChange>,
  describe: (change: EventChange) => string,
): Promise<EventChangeState> {
  const user = await requireUser();
  try {
    const result = await change(user.id, eventId);
    revalidateApplications();
    return { ok: true, message: describe(result) };
  } catch (error) {
    if (error instanceof LastEventError) {
      return {
        ok: false,
        error: "This is the application's only event, so it can't be undone.",
      };
    }
    if (error instanceof NotFoundError) {
      return { ok: false, error: "This event no longer exists." };
    }
    console.error("event_change_failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return { ok: false, error: "Something went wrong. Try again." };
  }
}

/** Undoes an event, such as a status change made by mistake. */
export async function undoEventAction(
  eventId: string,
): Promise<EventChangeState> {
  return changeEvent(eventId, revertEvent, (change) =>
    change.status === change.previousStatus
      ? `Undone. ${change.companyName} stays in ${statusLabel(change)}.`
      : `Undone. ${change.companyName} is back in ${statusLabel(change)}.`,
  );
}

/** Brings back an event that was undone. */
export async function restoreEventAction(
  eventId: string,
): Promise<EventChangeState> {
  return changeEvent(
    eventId,
    restoreEvent,
    (change) => `Restored. ${change.companyName} is in ${statusLabel(change)}.`,
  );
}
