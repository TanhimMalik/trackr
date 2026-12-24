"use server";

import type { SubmissionOutcome } from "@trackr/domain";
import { revalidatePath } from "next/cache";
import type { ApplicationFormState } from "@/app/(app)/applications/actions";
import { requireUser } from "@/server/auth/session";
import { DEMO_CAPTURES } from "@/server/demo/captures";
import { DEMO_EMAILS } from "@/server/demo/emails";
import { NotFoundError } from "@/server/services/errors";
import { revokeExtensionSession } from "@/server/services/extension-auth";
import { ingestExtensionSubmission } from "@/server/services/extension-ingestion";
import {
  GmailApiDisabledError,
  GmailTemporaryError,
} from "@/server/integrations/gmail-api";
import { deliverDemoEmail } from "@/server/services/demo-inbox";
import { saveDemoTriage } from "@/server/services/demo-triage";
import { demoSimulationBlocked } from "@/server/services/demo-workspace";
import type { MessageOutcome } from "@/server/services/email-processing";
import {
  disconnectGmail,
  GmailNotConnectedError,
  GmailReauthRequiredError,
} from "@/server/services/gmail-connection";
import {
  GmailNotConfiguredError,
  GmailSyncBusyError,
  restartGmailSync,
  syncGmail,
  type SyncResult,
} from "@/server/services/gmail-sync";

export async function disconnectBrowserAction(
  sessionId: string,
): Promise<ApplicationFormState> {
  const user = await requireUser();
  try {
    await revokeExtensionSession(user.id, sessionId);
  } catch (error) {
    if (error instanceof NotFoundError) {
      return { ok: false, error: "This browser is already disconnected." };
    }
    throw error;
  }
  revalidatePath("/integrations");
  return { ok: true, message: "Browser disconnected." };
}

export type SimulatedCaptureResult =
  | {
      ok: true;
      message: string;
      href: string;
      outcome: SubmissionOutcome;
    }
  | { ok: false; error: string };

const CAPTURE_MESSAGES: Record<SubmissionOutcome, (company: string) => string> =
  {
    CREATED: (company) => `${company} was added to your board as Applied.`,
    MATCHED_EXISTING: (company) =>
      `Matched your saved ${company} application and marked it Applied.`,
    POSSIBLE_DUPLICATE: (company) =>
      `Added ${company}, and asked whether it duplicates the one you track.`,
  };

/**
 * Demo only: sends a sample submission through the same pipeline the
 * extension uses, so visitors can see it work without installing anything.
 */
export async function simulateCaptureAction(
  captureId: string,
): Promise<SimulatedCaptureResult> {
  const user = await requireUser();
  const capture = DEMO_CAPTURES.find((item) => item.id === captureId);
  if (!user.isDemo || !capture) {
    return { ok: false, error: "Simulated captures are only in the demo." };
  }
  const blocked = await demoSimulationBlocked(user.id);
  if (blocked) return { ok: false, error: blocked };

  const { applicationId, outcome } = await ingestExtensionSubmission(user.id, {
    clientSubmissionId: crypto.randomUUID(),
    captureMode: capture.captureMode,
    platform: capture.platform,
    companyName: capture.companyName,
    jobTitle: capture.jobTitle,
    jobUrl: capture.jobUrl,
    location: capture.location,
    submittedAt: new Date().toISOString(),
  });
  revalidatePath("/", "layout");
  return {
    ok: true,
    outcome,
    message: CAPTURE_MESSAGES[outcome](capture.companyName),
    href:
      outcome === "POSSIBLE_DUPLICATE"
        ? "/activity?tab=review"
        : `/applications/${applicationId}`,
  };
}

export type SimulatedEmailResult =
  | { ok: true; message: string; href: string | null }
  | { ok: false; error: string };

const EMAIL_MESSAGES: Record<MessageOutcome, string> = {
  applied: "Read it and updated the application.",
  created: "Read it and added the application to your board.",
  review: "Not sure where it belongs, so it's waiting in Needs review.",
  ignored: "Not about a job you applied to, so it was left alone.",
  skipped: "Already read.",
};

/**
 * Demo only: delivers a sample email to the same pipeline Gmail sync uses,
 * as though it had just arrived.
 */
export async function simulateEmailAction(
  emailId: string,
): Promise<SimulatedEmailResult> {
  const user = await requireUser();
  const email = DEMO_EMAILS.find((item) => item.id === emailId);
  if (!user.isDemo || !email) {
    return { ok: false, error: "The simulated inbox is only in the demo." };
  }
  const blocked = await demoSimulationBlocked(user.id);
  if (blocked) return { ok: false, error: blocked };

  const { outcome, applicationId } = await deliverDemoEmail(user.id, email);
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: EMAIL_MESSAGES[outcome],
    href:
      outcome === "review"
        ? "/activity?tab=review"
        : applicationId
          ? `/applications/${applicationId}`
          : null,
  };
}

/**
 * Demo only: saves sample postings from the pretend browser window, the way
 * the extension's triage does, so visitors can try it without installing it.
 */
export async function simulateTriageSaveAction(
  ids: string[],
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const user = await requireUser();
  if (!user.isDemo) {
    return { ok: false, error: "The sample tabs are only in the demo." };
  }
  const blocked = await demoSimulationBlocked(user.id);
  if (blocked) return { ok: false, error: blocked };
  const saved = await saveDemoTriage(user.id, ids);
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: `Saved ${saved} job${saved === 1 ? "" : "s"} to your board, already scored.`,
  };
}

export async function disconnectGmailAction(): Promise<ApplicationFormState> {
  const user = await requireUser();
  await disconnectGmail(user.id);
  revalidatePath("/integrations");
  return {
    ok: true,
    message: "Gmail disconnected. Callback's access was revoked.",
  };
}

export type GmailSyncState =
  | {
      ok: true;
      processed: number;
      hasMore: boolean;
      outcomes: SyncResult["outcomes"];
    }
  | { ok: false; error: string };

/** Reads the next batch of Gmail. The page calls it again while `hasMore`. */
export async function syncGmailAction(): Promise<GmailSyncState> {
  const user = await requireUser();
  if (user.isDemo) {
    return {
      ok: false,
      error: "Gmail needs a real account, not a demo workspace.",
    };
  }
  try {
    const result = await syncGmail(user.id);
    if (!result.hasMore) revalidatePath("/", "layout");
    return { ok: true, ...result };
  } catch (error) {
    revalidatePath("/integrations");
    if (error instanceof GmailSyncBusyError) {
      return {
        ok: false,
        error: "A sync is already running. Try again in a minute.",
      };
    }
    if (error instanceof GmailReauthRequiredError) {
      return {
        ok: false,
        error:
          "Google ended Callback's access. Reconnect Gmail to keep syncing.",
      };
    }
    if (error instanceof GmailApiDisabledError) {
      return {
        ok: false,
        error:
          "The Gmail API isn't enabled for this app's Google Cloud project.",
      };
    }
    if (error instanceof GmailNotConnectedError) {
      return { ok: false, error: "Gmail isn't connected." };
    }
    if (error instanceof GmailNotConfiguredError) {
      return { ok: false, error: "Gmail isn't available on this site yet." };
    }
    if (error instanceof GmailTemporaryError) {
      return {
        ok: false,
        error: "Gmail is busy right now. Try again in a minute.",
      };
    }
    console.error("gmail_sync_failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return {
      ok: false,
      error: "Something went wrong syncing Gmail. Try again.",
    };
  }
}

/** Clears undecided emails so the next sync reads the last 90 days again. */
export async function restartGmailSyncAction(): Promise<ApplicationFormState> {
  const user = await requireUser();
  if (user.isDemo) return { ok: false, error: "Gmail needs a real account." };
  try {
    await restartGmailSync(user.id);
  } catch (error) {
    if (error instanceof GmailSyncBusyError) {
      return {
        ok: false,
        error: "A sync is running. Try again when it finishes.",
      };
    }
    if (error instanceof GmailNotConnectedError) {
      return { ok: false, error: "Gmail isn't connected." };
    }
    throw error;
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Re-checking the last 90 days." };
}
