import type { ApplicationStatus } from "@trackr/domain";

/**
 * How a status is drawn as a line: thicker and stronger the further along it
 * is. Statuses without a line (saved, closed) are missing.
 */
export const STATUS_LINE: Partial<Record<ApplicationStatus, string>> = {
  APPLIED: "h-[3px] bg-status-applied",
  ASSESSMENT: "h-[5px] bg-status-assessment",
  RECRUITER_SCREEN: "h-[5px] bg-status-assessment",
  INTERVIEW: "h-2 bg-status-interview",
  FINAL_ROUND: "h-[11px] bg-status-final",
  OFFER: "h-[11px] bg-status-offer",
};

/** The same lines running down the page, for an application's own timeline. */
export const STATUS_LINE_DOWN: Partial<Record<ApplicationStatus, string>> = {
  APPLIED: "w-[3px] bg-status-applied",
  ASSESSMENT: "w-[5px] bg-status-assessment",
  RECRUITER_SCREEN: "w-[5px] bg-status-assessment",
  INTERVIEW: "w-2 bg-status-interview",
  FINAL_ROUND: "w-[11px] bg-status-final",
  OFFER: "w-[11px] bg-status-offer",
};
