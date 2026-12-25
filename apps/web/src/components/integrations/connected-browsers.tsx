"use client";

import { useState } from "react";
import { disconnectBrowserAction } from "@/app/(app)/integrations/actions";
import { DateText } from "@/components/date-text";
import { ConfirmDeleteDialog } from "@/components/forms/confirm-delete-dialog";
import { Button } from "@/components/ui/button";
import { EXTENSION_INSTALL_URL } from "@/lib/integrations";
import type { ConnectedBrowser } from "@/server/services/extension-auth";

/** Browsers connected through the extension, each of which can be cut off. */
export function ConnectedBrowsers({
  browsers,
}: {
  browsers: ConnectedBrowser[];
}) {
  if (browsers.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-60 space-y-0.5">
          <p className="font-medium">No browser connected</p>
          <p className="text-muted-foreground">
            Install the extension, then choose Connect account in its popup.
          </p>
        </div>
        <Button variant="outline" asChild>
          <a
            href={EXTENSION_INSTALL_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            How to install it
          </a>
        </Button>
      </div>
    );
  }

  return (
    <ul>
      {browsers.map((browser) => (
        <BrowserRow key={browser.id} browser={browser} />
      ))}
    </ul>
  );
}

function BrowserRow({ browser }: { browser: ConnectedBrowser }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <li className="flex items-center gap-3 border-t py-2.5 first:border-t-0 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{browser.label}</p>
        <p className="text-muted-foreground">
          Connected <DateText date={browser.createdAt} />
          {browser.lastUsedAt && (
            <>
              , last used <DateText date={browser.lastUsedAt} relative />
            </>
          )}
        </p>
      </div>
      <Button
        variant="ghost"
        onClick={() => setConfirming(true)}
        aria-label={`Disconnect ${browser.label}`}
      >
        Disconnect
      </Button>
      <ConfirmDeleteDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Disconnect ${browser.label}?`}
        description="The extension in that browser stops adding applications right away. You can connect it again from its popup."
        confirmLabel="Disconnect"
        pendingLabel="Disconnecting…"
        onConfirm={() => disconnectBrowserAction(browser.id)}
      />
    </li>
  );
}
