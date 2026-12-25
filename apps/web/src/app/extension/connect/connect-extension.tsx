"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { authorizeExtensionAction } from "./actions";

type ChromeRuntime = {
  sendMessage: (
    extensionId: string,
    message: unknown,
    callback: (response: unknown) => void,
  ) => void;
  lastError?: { message?: string };
};

/** Present on pages an installed extension allows to message it. */
function chromeRuntime(): ChromeRuntime | null {
  const chrome = (globalThis as { chrome?: { runtime?: ChromeRuntime } })
    .chrome;
  return typeof chrome?.runtime?.sendMessage === "function"
    ? chrome.runtime
    : null;
}

function sendCode(extensionId: string, code: string): Promise<boolean> {
  const runtime = chromeRuntime();
  if (!runtime) return Promise.resolve(false);
  return new Promise((resolve) => {
    runtime.sendMessage(
      extensionId,
      { type: "TRACKR_CONNECT", code },
      (response) => {
        resolve(
          !runtime.lastError &&
            (response as { ok?: boolean } | undefined)?.ok === true,
        );
      },
    );
  });
}

type State = "idle" | "connected" | "failed";

export function ConnectExtension({
  extensionId,
  account,
}: {
  extensionId: string;
  account: string;
}) {
  const [state, setState] = useState<State>("idle");
  const [pending, startTransition] = useTransition();

  function authorize() {
    startTransition(async () => {
      const { code } = await authorizeExtensionAction();
      setState((await sendCode(extensionId, code)) ? "connected" : "failed");
    });
  }

  if (state === "connected") {
    return (
      <div role="status" className="space-y-1">
        <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <CircleCheck className="size-5 text-success" aria-hidden="true" />
          Extension connected
        </h1>
        <p className="text-muted-foreground">
          Applications you submit on supported job sites will now appear in
          Callback. You can close this tab.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">
          Connect the Callback extension
        </h1>
        <p className="text-muted-foreground">
          The extension will add applications you submit on Greenhouse, Lever
          and Ashby to{" "}
          <span className="font-medium text-foreground">{account}</span>. It
          can&apos;t read your email or your browsing history.
        </p>
      </div>
      {state === "failed" && (
        <Notice>
          Couldn&apos;t reach the extension. Make sure it&apos;s installed in
          this browser, then open Connect account from its popup again.
        </Notice>
      )}
      <div className="flex gap-2">
        <Button onClick={authorize} disabled={pending}>
          {pending ? "Connecting…" : "Authorize"}
        </Button>
        <Button variant="ghost" asChild>
          <Link href="/integrations">Cancel</Link>
        </Button>
      </div>
    </div>
  );
}
