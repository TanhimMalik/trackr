import { BriefcaseBusiness } from "lucide-react";
import type { Metadata } from "next";
import { AddApplicationButton } from "@/components/applications/application-dialogs";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { ActiveTimeline } from "@/components/overview/active-timeline";
import { Figures } from "@/components/overview/figures";
import { NeedsYou, type GmailProblem } from "@/components/overview/needs-you";
import { RecentChanges } from "@/components/overview/recent-changes";
import { gmailState } from "@/lib/gmail-state";
import { requireUser } from "@/server/auth/session";
import { listRecentAutomation } from "@/server/services/activity";
import { getAgenda } from "@/server/services/agenda";
import { getFunnels } from "@/server/services/analytics";
import {
  countApplications,
  listActiveApplications,
} from "@/server/services/applications";
import {
  getGmailConnection,
  type GmailConnection,
} from "@/server/services/gmail-connection";

export const metadata: Metadata = { title: "Overview" };

/** Long searches show the ones furthest along, and link to the rest. */
const MAX_ROWS = 20;
const MAX_CHANGES = 5;

function gmailProblem(
  connection: GmailConnection | null,
  now: Date,
): GmailProblem | null {
  const state = gmailState(connection, now);
  return state === "reconnect" || state === "not-syncing"
    ? { state, lastSyncedAt: connection?.lastSyncedAt ?? null }
    : null;
}

export default async function OverviewPage() {
  const user = await requireUser();
  const now = new Date();
  const [count, active, agenda, funnels, changes, gmail] = await Promise.all([
    countApplications(user.id),
    listActiveApplications(user.id, { limit: MAX_ROWS, now }),
    getAgenda(user.id, { now }),
    getFunnels(user.id),
    listRecentAutomation(user.id, MAX_CHANGES),
    getGmailConnection(user.id),
  ]);

  if (count === 0) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Overview" />
        <EmptyState
          icon={BriefcaseBusiness}
          title="No applications yet"
          description="Add an application to get started. Once Gmail and the browser extension are connected, Callback will add and update them for you."
          action={<AddApplicationButton />}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 sm:gap-x-6">
        <h1 className="text-2xl font-semibold tracking-tight max-sm:flex-1">
          {active.total === 1
            ? "1 application in play"
            : `${active.total} applications in play`}
        </h1>
        <Figures funnels={funnels} />
      </div>
      <NeedsYou
        agenda={agenda}
        gmail={user.isDemo ? null : gmailProblem(gmail, now)}
        now={now}
      />
      <ActiveTimeline
        applications={active.applications}
        total={active.total}
        agenda={agenda}
        now={now}
      />
      <RecentChanges items={changes} />
    </div>
  );
}
