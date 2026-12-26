import { describe, expect, it } from "vitest";
import { zonedTime } from "./time-zone";

const at = (on: string, hour: number, timeZone: string) =>
  zonedTime(on, hour * 60, timeZone).toISOString();

describe("zonedTime", () => {
  it("follows daylight saving", () => {
    expect(at("2026-10-15", 14, "America/New_York")).toBe(
      "2026-10-15T18:00:00.000Z",
    );
    expect(at("2026-11-15", 14, "America/New_York")).toBe(
      "2026-11-15T19:00:00.000Z",
    );
    // The clocks went back at 2 AM that morning.
    expect(at("2026-11-01", 9, "America/New_York")).toBe(
      "2026-11-01T14:00:00.000Z",
    );
  });

  it("crosses into another day in UTC", () => {
    expect(at("2026-10-15", 9, "Asia/Tokyo")).toBe("2026-10-15T00:00:00.000Z");
    expect(at("2026-10-15", 21, "America/Los_Angeles")).toBe(
      "2026-10-16T04:00:00.000Z",
    );
  });

  it("refuses a zone or a day that isn't real", () => {
    expect(() => at("2026-10-15", 9, "Not a zone")).toThrow(RangeError);
    expect(() => at("2026-13-45", 9, "UTC")).toThrow(RangeError);
  });
});
