"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DateText } from "@/components/date-text";
import { gmailState } from "@/lib/gmail-state";
import { cn } from "@/lib/utils";
import type { GmailConnection } from "@/server/services/gmail-connection";

/**
 * Whether Gmail is keeping applications up to date, linking to its settings.
 * Phones only show it when there is something to do.
 */
export function GmailStatus({
  connection,
  isDemo,
}: {
  connection: Pick<
    GmailConnection,
    "status" | "connectedAt" | "lastSyncedAt"
  > | null;
  isDemo: boolean;
}) {
  // Renders again on every navigation, so "3 hours ago" stays true.
  usePathname();
  const state = isDemo ? "demo" : gmailState(connection);
  const failing = state === "reconnect" || state === "not-syncing";

  return (
    <Link
      href="/integrations"
      data-failing={failing || undefined}
      className={cn(
        "rounded-md px-1.5 py-1 font-condensed text-xs whitespace-nowrap outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50",
        failing
          ? "font-semibold text-now"
          : "font-medium text-muted-foreground max-lg:hidden",
      )}
    >
      {state === "demo" && "Gmail: sample inbox"}
      {state === "connect" && "Connect Gmail"}
      {state === "reconnect" && "Reconnect Gmail"}
      {state === "not-syncing" && "Gmail isn't syncing"}
      {state === "ok" &&
        (connection?.lastSyncedAt ? (
          <>
            Gmail checked <DateText date={connection.lastSyncedAt} relative />
          </>
        ) : (
          "Gmail connected"
        ))}
    </Link>
  );
}
