import { describe, expect, it } from "vitest";
import { dueIn, formatPercent, quietFor, timeUntil } from "./overview";

const now = new Date(Date.UTC(2026, 9, 31, 12));
const hours = (count: number) =>
  new Date(now.getTime() + count * 60 * 60 * 1000);

describe("formatPercent", () => {
  it("rounds, and shows a dash without a baseline", () => {
    expect(formatPercent(0.236)).toBe("24%");
    expect(formatPercent(null)).toBe("—");
  });
});

describe("timeUntil", () => {
  it("counts days, then hours on the last day", () => {
    expect(timeUntil(hours(95.9), now)).toBe("in 4 days");
    expect(timeUntil(hours(25), now)).toBe("in 1 day");
    expect(timeUntil(hours(23.5), now)).toBe("in 23 hours");
    expect(timeUntil(hours(1), now)).toBe("in 1 hour");
    expect(timeUntil(hours(0.5), now)).toBe("within the hour");
  });
});

describe("dueIn", () => {
  it("counts to a moment, then how late it is", () => {
    const at = (count: number) =>
      dueIn({ kind: "time", at: hours(count).toISOString() }, now);
    expect(at(48)).toBe("due in 2 days");
    expect(at(5)).toBe("due in 5 hours");
    expect(at(-5)).toBe("overdue");
    expect(at(-24 * 3)).toBe("3 days overdue");
  });

  it("counts calendar days where the person is", () => {
    const on = (day: string, timeZone = "UTC") =>
      dueIn({ kind: "day", on: day }, now, timeZone);
    expect(on("2026-11-03")).toBe("due in 3 days");
    expect(on("2026-11-01")).toBe("due tomorrow");
    expect(on("2026-10-31")).toBe("due today");
    expect(on("2026-10-30")).toBe("1 day overdue");
    // Already November 1 there.
    expect(on("2026-11-01", "Pacific/Auckland")).toBe("due today");
  });
});

describe("quietFor", () => {
  it("counts whole days since the last news", () => {
    expect(quietFor(hours(-5), now)).toBe("today");
    expect(quietFor(hours(-30), now)).toBe("1 day quiet");
    expect(quietFor(hours(-24 * 18), now)).toBe("18 days quiet");
  });
});
