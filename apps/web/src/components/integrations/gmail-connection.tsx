"use client";

import type { IntegrationStatus } from "@trackr/domain";
import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  disconnectGmailAction,
  restartGmailSyncAction,
  syncGmailAction,
} from "@/app/(app)/integrations/actions";
import { DateText } from "@/components/date-text";
import { ConfirmDeleteDialog } from "@/components/forms/confirm-delete-dialog";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { GMAIL_CONNECT_HREF } from "@/lib/integrations";
import { cn } from "@/lib/utils";

export type GmailConnectionState =
  | { kind: "unavailable" }
  | { kind: "demo" }
  | {
      kind: "account";
      status: IntegrationStatus | null;
      email: string | null;
      connectedAt: Date | null;
      lastSyncedAt: Date | null;
      lastErrorCode: string | null;
      /** The hourly check has been missed. */
      late: boolean;
      /** Emails the model couldn't read, waiting to be asked again. */
      modelRetries: number;
    };

const RESULT_MESSAGES: Record<
  string,
  { tone: "success" | "error"; text: string }
> = {
  connected: { tone: "success", text: "Gmail connected." },
  denied: {
    tone: "error",
    text: "Gmail wasn't connected: access was declined on Google's screen.",
  },
  missing_scope: {
    tone: "error",
    text: "Gmail wasn't connected: Callback needs permission to read your email. Connect again and leave the Gmail box checked.",
  },
  expired: {
    tone: "error",
    text: "That sign-in attempt expired. Connect again.",
  },
  error: {
    tone: "error",
    text: "Something went wrong connecting Gmail. Try again.",
  },
  unavailable: {
    tone: "error",
    text: "Gmail isn't available on this site yet.",
  },
  demo: {
    tone: "error",
    text: "Gmail needs a real account, not a demo workspace.",
  },
};

// About 10,000 emails per click; past that, the next click carries on.
const MAX_BATCHES = 400;

/** "Checked 120 emails: 3 updates, 1 new application, 2 to review." */
function summarize(checked: number, outcomes: Record<string, number>) {
  const parts = [
    outcomes.applied &&
      `${outcomes.applied} update${outcomes.applied === 1 ? "" : "s"}`,
    outcomes.created &&
      `${outcomes.created} new application${outcomes.created === 1 ? "" : "s"}`,
    // Settling reviews from an earlier sync can take this below zero.
    (outcomes.review ?? 0) > 0 && `${outcomes.review} to review`,
  ].filter(Boolean);
  const emails = `${checked} new email${checked === 1 ? "" : "s"}`;
  return parts.length > 0
    ? `Checked ${emails}: ${parts.join(", ")}.`
    : `Checked ${emails}. Nothing needed updating.`;
}

export function GmailConnection({
  state,
  result,
}: {
  state: GmailConnectionState;
  result: string | null;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const message = result ? RESULT_MESSAGES[result] : undefined;
  const syncing = progress !== null;

  /** One batch; a dropped request is retried a few times before giving up. */
  async function syncWithRetries() {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await syncGmailAction();
      } catch {
        await new Promise((done) => setTimeout(done, 2000 * (attempt + 1)));
      }
    }
    return null;
  }

  async function sync() {
    setProgress(0);
    const totals = { applied: 0, created: 0, review: 0, ignored: 0 };
    let checked = 0;
    let more = false;
    try {
      for (let batch = 0; batch < MAX_BATCHES; batch++) {
        const outcome = await syncWithRetries();
        if (!outcome) {
          toast.error(
            "Sync stopped before it finished. Click Sync now to continue.",
          );
          return;
        }
        if (!outcome.ok) {
          toast.error(outcome.error);
          return;
        }
        checked += outcome.processed;
        for (const key of Object.keys(totals) as (keyof typeof totals)[]) {
          totals[key] += outcome.outcomes[key];
        }
        setProgress(checked);
        more = outcome.hasMore;
        if (!more) break;
      }
      const summary = summarize(checked, totals);
      toast.success(
        more ? `${summary} More email to read: Sync now continues.` : summary,
        {
          ...(totals.review > 0
            ? {
                action: {
                  label: "Review",
                  onClick: () => router.push("/review"),
                },
              }
            : {}),
          duration: 8000,
        },
      );
    } finally {
      setProgress(null);
      router.refresh();
    }
  }

  const connected =
    state.kind === "account" &&
    (state.status === "CONNECTED" || state.status === "ERROR");

  return (
    <>
      {message && (
        <Notice tone={message.tone} className="mb-4">
          {message.text}
        </Notice>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <GmailStatus state={state} />
        {connected && (
          <div className="flex flex-wrap gap-2">
            <Button onClick={sync} disabled={syncing}>
              <RefreshCw
                className={syncing ? "animate-spin" : undefined}
                aria-hidden="true"
              />
              {syncing
                ? progress > 0
                  ? `Checked ${progress}…`
                  : "Checking…"
                : state.status === "ERROR"
                  ? "Try again"
                  : "Sync now"}
            </Button>
            <Button
              variant="outline"
              onClick={() => setRechecking(true)}
              disabled={syncing}
            >
              Re-check past emails
            </Button>
            <Button
              variant="ghost"
              onClick={() => setConfirming(true)}
              disabled={syncing}
            >
              Disconnect
            </Button>
          </div>
        )}
        {state.kind === "account" && !connected && (
          <Button asChild>
            {/* A full navigation: the route redirects to Google. */}
            <a href={GMAIL_CONNECT_HREF}>
              {state.status === "NEEDS_REAUTH"
                ? "Reconnect Gmail"
                : "Connect Gmail"}
            </a>
          </Button>
        )}
        {state.kind === "demo" && (
          <Button variant="outline" asChild>
            <Link href="/signup">Create an account</Link>
          </Button>
        )}
      </div>

      <ConfirmDeleteDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Disconnect Gmail?"
        description="Callback's access is revoked at Google and it stops reading new email. Applications and their history stay as they are."
        confirmLabel="Disconnect"
        pendingLabel="Disconnecting…"
        onConfirm={disconnectGmailAction}
      />
      <ConfirmDeleteDialog
        open={rechecking}
        onOpenChange={setRechecking}
        title="Re-check the last 90 days?"
        description="Callback reads your recent email again with its latest rules. Applications and updates it already made stay as they are; emails waiting for review are looked at afresh."
        confirmLabel="Re-check"
        pendingLabel="Starting…"
        destructive={false}
        onConfirm={async () => {
          const result = await restartGmailSyncAction();
          if (result?.ok) void sync();
          return result;
        }}
      />
    </>
  );
}

/** Whether Gmail is connected, when it was last read, and what's wrong if anything is. */
function GmailStatus({ state }: { state: GmailConnectionState }) {
  if (state.kind === "unavailable") {
    return <p>Gmail isn&apos;t available on this site yet.</p>;
  }
  if (state.kind === "demo") {
    return (
      <p className="flex-1 basis-60">
        Connecting your own Gmail needs an account.
      </p>
    );
  }
  const { status, email, connectedAt, lastSyncedAt, lastErrorCode } = state;
  if (status === null || status === "DISCONNECTED") {
    return <p>Not connected.</p>;
  }

  const title =
    status === "NEEDS_REAUTH"
      ? "Google ended Callback's access"
      : status === "ERROR"
        ? "The last check failed"
        : `Connected${email ? ` as ${email}` : ""}`;
  const problems = [
    status === "NEEDS_REAUTH" &&
      "Reconnect to keep your applications up to date.",
    status === "ERROR" &&
      (lastErrorCode === "gmail_api_disabled"
        ? "The Gmail API isn't enabled for this app's Google Cloud project. Enable it, then try again."
        : "Trying again picks up where it stopped."),
    status === "CONNECTED" &&
      (lastErrorCode === "gmail_unavailable"
        ? "The last check couldn't finish because Gmail didn't respond. Sync now tries again."
        : state.late &&
          "The hourly check hasn't run lately. Sync now catches up."),
    state.modelRetries > 0 &&
      `Claude couldn't read ${state.modelRetries} email${state.modelRetries === 1 ? "" : "s"}. The rules handled ${state.modelRetries === 1 ? "it" : "them"} for now, and Callback asks again once a day.`,
  ].filter((problem) => problem !== false);
  const failing = status !== "CONNECTED";

  return (
    <div className="min-w-0 flex-1 basis-60 space-y-0.5">
      <p
        className={cn(
          "font-medium [overflow-wrap:anywhere]",
          failing && "font-semibold text-now",
        )}
      >
        {title}
      </p>
      <p
        className={
          state.late && !failing
            ? "font-semibold text-now"
            : "text-muted-foreground"
        }
      >
        {lastSyncedAt ? (
          <>
            {failing ? "Nothing read since " : "Last checked "}
            <DateText date={lastSyncedAt} relative={!failing} />
          </>
        ) : (
          connectedAt && (
            <>
              Connected <DateText date={connectedAt} />, not checked yet
            </>
          )
        )}
      </p>
      {problems.map((problem) => (
        <p key={problem} className="max-w-prose">
          {problem}
        </p>
      ))}
    </div>
  );
}
