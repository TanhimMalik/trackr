import type { Application } from "@/server/db/types";
import type { Agenda } from "@/server/services/agenda";
import type {
  BoardApplication,
  TrackedApplication,
} from "@/server/services/applications";
import type { BoardItem } from "./application-card";
import type { ApplicationFormDefaults } from "./application-form";
import type { TableItem } from "./applications-table";
import { formDefaultsFor } from "./form-defaults";
import type { News } from "./last-news";

/** What the board and the table both show of an application. */
export type ListItem = News & {
  id: string;
  companyName: string;
  companyDomain: string | null;
  jobTitle: string;
  /** How well the job fits the resume profile, when scored. */
  fitScore: number | null;
  defaults: ApplicationFormDefaults;
};

/** When each application's next interview is, and since when a follow-up is due. */
export function agendaDates({
  interviews,
  followUps,
}: Pick<Agenda, "interviews" | "followUps">) {
  const quietSince = new Map(
    followUps.map((due) => [due.applicationId, due.quietSince]),
  );
  return (id: string): Pick<News, "nextInterviewAt" | "followUpSince"> => ({
    // Soonest first, so the first one found is the next one.
    nextInterviewAt:
      interviews.find(({ applicationId }) => applicationId === id)?.at ?? null,
    followUpSince: quietSince.get(id) ?? null,
  });
}

function toListItem(
  application: Application,
  datesFor: ReturnType<typeof agendaDates>,
): ListItem {
  return {
    id: application.id,
    companyName: application.companyName,
    companyDomain: application.companyDomain,
    jobTitle: application.jobTitle,
    status: application.currentStatus,
    lastActivityAt: application.lastActivityAt,
    ...datesFor(application.id),
    fitScore: application.fitScore,
    defaults: formDefaultsFor(application, { description: false }),
  };
}

export const toBoardItem = (
  application: BoardApplication,
  datesFor: ReturnType<typeof agendaDates>,
): BoardItem => ({
  ...toListItem(application, datesFor),
  signal: application.signal,
});

export const toTableItem = (
  application: TrackedApplication,
  datesFor: ReturnType<typeof agendaDates>,
): TableItem => ({
  ...toListItem(application, datesFor),
  appliedAt: application.appliedAt,
  source: application.source,
  location: application.location,
  track: application.track,
});
