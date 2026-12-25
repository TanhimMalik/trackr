import { BOARD_COLUMNS } from "@trackr/domain";
import { FileText, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AddApplicationButton } from "@/components/applications/application-dialogs";
import { ApplicationsBoard } from "@/components/applications/applications-board";
import { ApplicationsTable } from "@/components/applications/applications-table";
import { ApplicationsToolbar } from "@/components/applications/applications-toolbar";
import {
  agendaDates,
  toBoardItem,
  toTableItem,
} from "@/components/applications/list-items";
import {
  ViewToggle,
  type ApplicationsView,
} from "@/components/applications/view-toggle";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { parseApplicationFilters } from "@/lib/applications/filters";
import { requireUser } from "@/server/auth/session";
import { getAgenda } from "@/server/services/agenda";
import {
  countApplications,
  listApplications,
  listBoardApplications,
  withTracks,
  type BoardApplication,
  type TrackedApplication,
} from "@/server/services/applications";

export const metadata: Metadata = { title: "Applications" };

const ALL_COLUMNS = BOARD_COLUMNS.map((column) => column.id);

export default async function ApplicationsPage({
  searchParams,
}: PageProps<"/applications">) {
  const user = await requireUser();
  const params = await searchParams;
  const view: ApplicationsView = params.view === "table" ? "table" : "board";
  const filters = parseApplicationFilters(params);

  const now = new Date();

  const [totalCount, agenda, list] = await Promise.all([
    countApplications(user.id),
    getAgenda(user.id, { now }),
    view === "board"
      ? listBoardApplications(user.id, filters)
      : listApplications(user.id, filters).then((applications) =>
          withTracks(user.id, applications, { now }),
        ),
  ]);
  const datesFor = agendaDates(agenda);

  if (totalCount === 0) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Applications" />
        <EmptyState
          icon={FileText}
          title="No applications yet"
          description="Add an application by hand. Once the browser extension and Gmail are connected, applications will appear here on their own."
          action={<AddApplicationButton />}
        />
      </div>
    );
  }

  const noMatches = (
    <EmptyState
      icon={SearchX}
      title="No matching applications"
      description="Try a different search, or clear the filters to see everything."
      action={
        <Button variant="outline" asChild>
          <Link
            href={
              view === "table" ? "/applications?view=table" : "/applications"
            }
          >
            Clear filters
          </Link>
        </Button>
      }
    />
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Applications"
        actions={
          <>
            <ViewToggle view={view} />
            <AddApplicationButton />
          </>
        }
      />
      <ApplicationsToolbar
        filters={filters}
        resultCount={list.length}
        totalCount={totalCount}
        view={view}
      >
        {list.length === 0 ? (
          noMatches
        ) : view === "board" ? (
          <ApplicationsBoard
            items={(list as BoardApplication[]).map((application) =>
              toBoardItem(application, datesFor),
            )}
            columnIds={ALL_COLUMNS}
            now={now}
          />
        ) : (
          <ApplicationsTable
            items={(list as TrackedApplication[]).map((application) =>
              toTableItem(application, datesFor),
            )}
            filters={filters}
            now={now}
          />
        )}
      </ApplicationsToolbar>
    </div>
  );
}
