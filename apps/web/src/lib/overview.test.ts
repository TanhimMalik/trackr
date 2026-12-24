import { describe, expect, it } from "vitest";
import { formatPercent, quietFor, timeUntil } from "./overview";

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

describe("quietFor", () => {
  it("counts whole days since the last news", () => {
    expect(quietFor(hours(-5), now)).toBe("today");
    expect(quietFor(hours(-30), now)).toBe("1 day quiet");
    expect(quietFor(hours(-24 * 18), now)).toBe("18 days quiet");
  });
});
