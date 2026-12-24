import {
  computeFunnel,
  type ApplicationProgress,
  type Funnel,
} from "./analytics";

const DAY_MS = 24 * 60 * 60 * 1000;

export const FUNNEL_PERIODS = {
  "30d": { label: "Last 30 days", days: 30 },
  "90d": { label: "Last 90 days", days: 90 },
  all: { label: "All time", days: null },
} as const satisfies Record<string, { label: string; days: number | null }>;

export type FunnelPeriod = keyof typeof FUNNEL_PERIODS;

/** The funnel for applications sent within the period (a cohort). */
export function funnelForPeriod(
  progress: readonly ApplicationProgress[],
  period: FunnelPeriod,
  now: Date,
): Funnel {
  const { days } = FUNNEL_PERIODS[period];
  return computeFunnel(
    progress.filter(
      ({ appliedAt }) =>
        appliedAt !== null &&
        (days === null ||
          (appliedAt <= now &&
            appliedAt.getTime() > now.getTime() - days * DAY_MS)),
    ),
  );
}
