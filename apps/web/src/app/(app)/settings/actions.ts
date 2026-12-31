"use server";

import type { AutomationSettings } from "@trackr/domain";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import type { ApplicationFormState } from "@/app/(app)/applications/actions";
import { firstErrorPerField } from "@/lib/forms";
import { requireUser } from "@/server/auth/session";
import { endSupabaseSession } from "@/server/auth/supabase";
import {
  DuplicateResumeError,
  NotFoundError,
  ResumeLimitError,
} from "@/server/services/errors";
import {
  deleteResumeProfile,
  updateFitPreferences,
} from "@/server/services/fit";
import { deleteAccount, deleteEmailData } from "@/server/services/privacy";
import {
  addResume,
  deleteResume,
  MAX_RESUMES,
  putResumeInUse,
  renameResume,
} from "@/server/services/resumes";
import {
  setAssessmentReminders,
  setAutoTrackSupportedSites,
  setEmailAutomation,
  setTimeZone,
  updateFollowUpSettings,
  type FollowUpSettings,
} from "@/server/services/settings";

export type SettingsState =
  | { ok: true; message: string; settings: FollowUpSettings }
  | { ok: false; error: string };

export async function updateFollowUpSettingsAction(
  input: FollowUpSettings,
): Promise<SettingsState> {
  const user = await requireUser();
  try {
    const settings = await updateFollowUpSettings(user.id, input);
    revalidatePath("/", "layout");
    return {
      ok: true,
      message: settings.enabled
        ? `Reminders after ${settings.afterDays} days of silence.`
        : "Follow-up reminders turned off.",
      settings,
    };
  } catch (error) {
    if (error instanceof ZodError) {
      return { ok: false, error: "Pick one of the offered intervals." };
    }
    console.error("settings_update_failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return { ok: false, error: "Couldn't save your settings. Try again." };
  }
}

export async function setAssessmentRemindersAction(
  enabled: boolean,
): Promise<ActionResult> {
  const user = await requireUser();
  try {
    const value = await setAssessmentReminders(user.id, enabled);
    revalidatePath("/settings");
    return {
      ok: true,
      message: value
        ? "Assessment reminders turned on."
        : "Assessment reminders turned off.",
    };
  } catch {
    return { ok: false, error: "Couldn't save your settings. Try again." };
  }
}

/** Saved quietly from the browser; a zone it can't read changes nothing. */
export async function saveTimeZoneAction(timeZone: string): Promise<void> {
  const user = await requireUser();
  try {
    await setTimeZone(user.id, timeZone);
  } catch (error) {
    console.error("time_zone_save_failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
  }
}

export async function setAutoTrackAction(
  enabled: boolean,
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const user = await requireUser();
  try {
    const value = await setAutoTrackSupportedSites(user.id, enabled);
    revalidatePath("/settings");
    return {
      ok: true,
      message: value
        ? "The extension will track applications as you submit them."
        : "The extension will only track jobs you add from its popup.",
    };
  } catch {
    return { ok: false, error: "Couldn't save your settings. Try again." };
  }
}

export async function setEmailAutomationAction(
  settings: AutomationSettings,
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const user = await requireUser();
  try {
    const saved = await setEmailAutomation(user.id, settings);
    revalidatePath("/settings");
    return {
      ok: true,
      message: !saved.autoUpdateEnabled
        ? "Every update from email will wait for you to confirm it."
        : saved.askBeforeMediumConfidence
          ? "Only near-certain updates will be applied on their own."
          : "Clear updates from email will be applied automatically.",
    };
  } catch {
    return { ok: false, error: "Couldn't save your settings. Try again." };
  }
}

export async function deleteEmailDataAction(): Promise<
  { ok: true; message: string } | { ok: false; error: string }
> {
  const user = await requireUser();
  try {
    const { emails } = await deleteEmailData(user.id);
    revalidatePath("/", "layout");
    return {
      ok: true,
      message: `Deleted ${emails} stored email${emails === 1 ? "" : "s"}. Applications and their history are unchanged.`,
    };
  } catch (error) {
    console.error("email_data_delete_failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return { ok: false, error: "Couldn't delete your email data. Try again." };
  }
}

/** Deletes the account and everything in it, then signs out. */
export async function deleteAccountAction(
  confirmation: string,
): Promise<{ ok: false; error: string }> {
  const user = await requireUser();
  if (user.isDemo) {
    return { ok: false, error: "End the demo from the banner instead." };
  }
  if (confirmation.trim().toLowerCase() !== "delete") {
    return { ok: false, error: "Type delete to confirm." };
  }
  try {
    await deleteAccount(user.id);
  } catch (error) {
    console.error("account_delete_failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return { ok: false, error: "Couldn't delete your account. Try again." };
  }
  await endSupabaseSession();
  redirect("/?account=deleted");
}

export type ActionResult =
  { ok: true; message: string } | { ok: false; error: string };

/** Saves where and how the person wants to work, used in the location and pay part of fit. */
export async function updateFitPreferencesAction(
  input: unknown,
): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await updateFitPreferences(user.id, input);
    revalidatePath("/", "layout");
    return {
      ok: true,
      message: "Saved. Scores update the next time each one is checked.",
    };
  } catch (error) {
    if (error instanceof ZodError) {
      return { ok: false, error: "Check the salary: whole numbers only." };
    }
    return { ok: false, error: "Add your resume first." };
  }
}

/** Forgets the resume profile and every fit score made from it. */
export async function deleteResumeProfileAction(): Promise<ActionResult> {
  const user = await requireUser();
  if (user.isDemo) {
    return { ok: false, error: "The demo's sample resume stays in place." };
  }
  await deleteResumeProfile(user.id);
  revalidatePath("/", "layout");
  return { ok: true, message: "Your resume profile and fit scores are gone." };
}

/** Runs a change to the resumes the person sends, and says how it went. */
async function changeResumes(
  change: (userId: string) => Promise<string>,
): Promise<ApplicationFormState> {
  const user = await requireUser();
  try {
    const message = await change(user.id);
    revalidatePath("/", "layout");
    return { ok: true, message };
  } catch (error) {
    if (error instanceof ZodError) {
      return { ok: false, fieldErrors: firstErrorPerField(error) };
    }
    if (error instanceof DuplicateResumeError) {
      return {
        ok: false,
        fieldErrors: { name: "Another resume has this name." },
      };
    }
    if (error instanceof ResumeLimitError) {
      return {
        ok: false,
        error: `You can have up to ${MAX_RESUMES} resumes. Delete one first.`,
      };
    }
    if (error instanceof NotFoundError) {
      return { ok: false, error: "This resume no longer exists." };
    }
    console.error("resume_change_failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return { ok: false, error: "Something went wrong. Try again." };
  }
}

export async function addResumeAction(
  _state: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  return changeResumes(async (userId) => {
    const { name } = await addResume(userId, { name: formData.get("name") });
    return `Added ${name}.`;
  });
}

export async function renameResumeAction(
  resumeId: string,
  _state: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  return changeResumes(async (userId) => {
    await renameResume(userId, resumeId, { name: formData.get("name") });
    return "Resume renamed.";
  });
}

export async function putResumeInUseAction(
  resumeId: string,
): Promise<ApplicationFormState> {
  return changeResumes(async (userId) => {
    const { name } = await putResumeInUse(userId, resumeId);
    return `New applications will get ${name}.`;
  });
}

export async function deleteResumeAction(
  resumeId: string,
): Promise<ApplicationFormState> {
  return changeResumes(async (userId) => {
    await deleteResume(userId, resumeId);
    return "Resume deleted.";
  });
}
