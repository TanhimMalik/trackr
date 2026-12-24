const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** "24%", or a dash when there is nothing to divide by. */
export function formatPercent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value * 100)}%`;
}

const plural = (count: number, unit: string) =>
  `${count} ${count === 1 ? unit : `${unit}s`}`;

/** "18 days", in whole days that have passed. */
export const daysSince = (date: Date, now: Date) =>
  plural(Math.floor((now.getTime() - date.getTime()) / DAY_MS), "day");

/** "in 4 days", or in hours on the last day. */
export function timeUntil(date: Date, now: Date): string {
  const left = date.getTime() - now.getTime();
  if (left >= DAY_MS) return `in ${plural(Math.round(left / DAY_MS), "day")}`;
  if (left >= HOUR_MS) {
    return `in ${plural(Math.floor(left / HOUR_MS), "hour")}`;
  }
  return "within the hour";
}

/** How long an open application has been quiet. */
export function quietFor(since: Date, now: Date): string {
  return now.getTime() - since.getTime() < DAY_MS
    ? "today"
    : `${daysSince(since, now)} quiet`;
}
