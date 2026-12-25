"use client";

import { PLACEHOLDER_JOB_TITLE, type ApplicationStatus } from "@trackr/domain";
import { Ellipsis, ExternalLink, Maximize2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  DeleteApplicationDialog,
  EditApplicationDialog,
} from "./application-dialogs";
import type { ApplicationFormDefaults } from "./application-form";
import { DetailNotice } from "./detail-section";
import { LogActivityDialog } from "./log-activity-dialog";
import { StageMenu } from "./stage-menu";

/** Status, edit, posting and delete controls for the application detail view. */
export function ApplicationDetailActions({
  applicationId,
  status,
  defaults,
  variant,
}: {
  applicationId: string;
  status: ApplicationStatus;
  defaults: ApplicationFormDefaults;
  variant: "drawer" | "page";
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"edit" | "log" | "delete" | null>(null);

  // Leave the detail view once the application is gone.
  const onDeleted = () =>
    variant === "drawer" ? router.back() : router.push("/applications");

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <StageMenu
          applicationId={applicationId}
          companyName={defaults.companyName}
          status={status}
        />

        <Button variant="outline" onClick={() => setDialog("log")}>
          Log activity
        </Button>

        <Button variant="outline" onClick={() => setDialog("edit")}>
          Edit
        </Button>

        {defaults.jobUrl && (
          <Button variant="outline" asChild>
            <a href={defaults.jobUrl} target="_blank" rel="noopener noreferrer">
              Job posting
              <ExternalLink className="text-muted-foreground" />
            </a>
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="More actions">
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            {variant === "drawer" && (
              // A full page load, so the link is not intercepted back into the drawer.
              <DropdownMenuItem asChild>
                <a href={`/applications/${applicationId}`}>
                  <Maximize2 />
                  Open full page
                </a>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setDialog("delete")}
            >
              <Trash2 />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {!defaults.jobTitle && (
        // Started from an email that didn't name the role.
        <DetailNotice
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDialog("edit")}
            >
              Add role
            </Button>
          }
        >
          The email didn&apos;t say which role this is.
        </DetailNotice>
      )}
      <EditApplicationDialog
        applicationId={applicationId}
        defaults={defaults}
        open={dialog === "edit"}
        onOpenChange={(open) => setDialog(open ? "edit" : null)}
      />
      <LogActivityDialog
        applicationId={applicationId}
        companyName={defaults.companyName}
        open={dialog === "log"}
        onOpenChange={(open) => setDialog(open ? "log" : null)}
      />
      <DeleteApplicationDialog
        applicationId={applicationId}
        label={`${defaults.companyName} · ${defaults.jobTitle || PLACEHOLDER_JOB_TITLE}`}
        open={dialog === "delete"}
        onOpenChange={(open) => setDialog(open ? "delete" : null)}
        onDeleted={onDeleted}
      />
    </>
  );
}
