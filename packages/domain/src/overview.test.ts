import { describe, expect, it } from "vitest";
import type { ApplicationProgress } from "./analytics";
import { funnelForPeriod } from "./overview";

const now = new Date(Date.UTC(2026, 9, 31, 12));
const daysAgo = (days: number) =>
  new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

const progress = (
  appliedDaysAgo: number | null,
  {
    respondedDaysAgo = null,
    interviewDaysAgo = null,
    offerDaysAgo = null,
  }: {
    respondedDaysAgo?: number | null;
    interviewDaysAgo?: number | null;
    offerDaysAgo?: number | null;
  } = {},
): ApplicationProgress => ({
  appliedAt: appliedDaysAgo === null ? null : daysAgo(appliedDaysAgo),
  firstResponseAt: respondedDaysAgo === null ? null : daysAgo(respondedDaysAgo),
  reachedInterview: interviewDaysAgo !== null || offerDaysAgo !== null,
  reachedFinalRound: offerDaysAgo !== null,
  reachedOffer: offerDaysAgo !== null,
  interviewAt: interviewDaysAgo === null ? null : daysAgo(interviewDaysAgo),
  offerAt: offerDaysAgo === null ? null : daysAgo(offerDaysAgo),
  rejected: false,
});

describe("funnelForPeriod", () => {
  const cohort = [
    progress(10, { respondedDaysAgo: 5, interviewDaysAgo: 3 }),
    progress(20),
    progress(60, { respondedDaysAgo: 50 }),
    progress(120, {
      respondedDaysAgo: 110,
      interviewDaysAgo: 100,
      offerDaysAgo: 90,
    }),
    progress(null),
  ];

  it("includes applications sent within the period", () => {
    expect(funnelForPeriod(cohort, "30d", now)).toMatchObject({
      applications: 2,
      responses: 1,
      interviews: 1,
      offers: 0,
    });
    expect(funnelForPeriod(cohort, "90d", now)).toMatchObject({
      applications: 3,
      responses: 2,
    });
  });

  it("covers every application sent for all time", () => {
    expect(funnelForPeriod(cohort, "all", now)).toEqual({
      applications: 4,
      responses: 3,
      interviews: 2,
      finalRounds: 1,
      offers: 1,
    });
  });
});
