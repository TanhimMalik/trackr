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
