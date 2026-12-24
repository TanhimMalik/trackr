import { describe, expect, it } from "vitest";
import { gmailState } from "./gmail-state";

const now = new Date("2026-12-24T12:00:00Z");
const hoursAgo = (hours: number) =>
  new Date(now.getTime() - hours * 60 * 60 * 1000);

const connected = {
  status: "CONNECTED" as const,
  connectedAt: hoursAgo(500),
  lastSyncedAt: hoursAgo(3),
};

describe("gmailState", () => {
  it("offers to connect when there is no connection", () => {
    expect(gmailState(null, now)).toBe("connect");
    expect(gmailState({ ...connected, status: "DISCONNECTED" }, now)).toBe(
      "connect",
    );
  });

  it("asks to reconnect once Google ends access", () => {
    expect(gmailState({ ...connected, status: "NEEDS_REAUTH" }, now)).toBe(
      "reconnect",
    );
  });

  it("is fine while the daily check keeps running", () => {
    expect(gmailState(connected, now)).toBe("ok");
    expect(gmailState({ ...connected, lastSyncedAt: hoursAgo(47) }, now)).toBe(
      "ok",
    );
  });

  it("says so when checks fail or stop happening", () => {
    expect(gmailState({ ...connected, status: "ERROR" }, now)).toBe(
      "not-syncing",
    );
    expect(gmailState({ ...connected, lastSyncedAt: hoursAgo(49) }, now)).toBe(
      "not-syncing",
    );
  });

  it("counts from connecting when nothing has been read yet", () => {
    const unread = { ...connected, lastSyncedAt: null };
    expect(gmailState({ ...unread, connectedAt: hoursAgo(1) }, now)).toBe("ok");
    expect(gmailState(unread, now)).toBe("not-syncing");
  });
});
