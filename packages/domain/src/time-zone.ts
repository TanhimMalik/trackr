/**
 * The moment a clock in the zone shows this time (in minutes after midnight)
 * on this day. Throws a RangeError when the zone or the day isn't real.
 */
export function zonedTime(on: string, minutes: number, timeZone: string): Date {
  const wall = Date.parse(on) + minutes * 60_000;
  const shown = (at: number) => {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        hourCycle: "h23",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
      })
        .formatToParts(at)
        .map(({ type, value }) => [type, Number(value)]),
    );
    return Date.UTC(
      parts.year!,
      parts.month! - 1,
      parts.day,
      parts.hour,
      parts.minute,
    );
  };
  const guess = wall - (shown(wall) - wall);
  return new Date(guess - (shown(guess) - wall));
}
