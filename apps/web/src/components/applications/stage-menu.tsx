"use client";

import {
  APPLICATION_STATUS_LABELS,
  type ApplicationStatus,
} from "@trackr/domain";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SELECTABLE_STATUSES } from "@/lib/applications/input";
import { cn } from "@/lib/utils";
import { StatusBadge, StatusMark } from "./status-badge";
import { useChangeStatus } from "./use-change-status";

/** The stages to pick from, inside any menu. */
export function StageOptions({
  status,
  onSelect,
}: {
  status: ApplicationStatus;
  onSelect: (status: ApplicationStatus) => void;
}) {
  return (
    <DropdownMenuRadioGroup
      value={status}
      onValueChange={(value) => onSelect(value as ApplicationStatus)}
    >
      {SELECTABLE_STATUSES.map((option) => (
        <DropdownMenuRadioItem key={option} value={option}>
          <StatusMark status={option} />
          {APPLICATION_STATUS_LABELS[option]}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

/** An application's stage, and the menu that changes it. */
export function StageMenu({
  applicationId,
  companyName,
  status,
  inRow = false,
  className,
}: {
  applicationId: string;
  companyName: string;
  status: ApplicationStatus;
  /** Plain until its row is hovered, so a long table stays quiet. */
  inRow?: boolean;
  className?: string;
}) {
  const { changeStatus, pending } = useChangeStatus(
    applicationId,
    companyName,
    status,
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={inRow ? "ghost" : "outline"}
          size={inRow ? "sm" : "default"}
          // Not disabled, which would drop the keyboard focus the menu returns.
          aria-busy={pending}
          aria-label={`${APPLICATION_STATUS_LABELS[status]}, change stage of ${companyName}`}
          className={cn(
            "aria-busy:opacity-60",
            inRow && "-ml-1.5 px-1.5 text-sm",
            className,
          )}
        >
          <StatusBadge status={status} />
          <ChevronDown
            className={cn(
              "text-muted-foreground",
              inRow &&
                "pointer-fine:opacity-0 pointer-fine:group-focus-within/row:opacity-100 pointer-fine:group-hover/row:opacity-100",
            )}
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44">
        <StageOptions status={status} onSelect={changeStatus} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
