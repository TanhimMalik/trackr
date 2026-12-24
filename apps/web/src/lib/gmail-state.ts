import type { IntegrationStatus } from "@trackr/domain";

/** What the header says about Gmail: how fresh it is, or what to do. */
export type GmailState = "connect" | "reconnect" | "not-syncing" | "ok";

// Gmail is read once a day, so two days means a run was missed.
const LATE_MS = 2 * 24 * 60 * 60 * 1000;

export function gmailState(
  connection: {
    status: IntegrationStatus;
    connectedAt: Date;
    lastSyncedAt: Date | null;
  } | null,
  now = new Date(),
): GmailState {
  if (!connection || connection.status === "DISCONNECTED") return "connect";
  if (connection.status === "NEEDS_REAUTH") return "reconnect";
  if (connection.status === "ERROR") return "not-syncing";
  const checked = connection.lastSyncedAt ?? connection.connectedAt;
  return now.getTime() - checked.getTime() > LATE_MS ? "not-syncing" : "ok";
}
