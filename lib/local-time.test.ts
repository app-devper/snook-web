import { describe, expect, it } from "vitest";
import { localDate, localDateTime, localTime } from "./local-time";

// The suite runs in Asia/Bangkok (vitest.config.mts).
describe("local time", () => {
  it("shows an instant on the hall's clock, not UTC", () => {
    expect(localDateTime("2026-12-17T18:05:00Z")).toBe("2026-12-18 01:05");
    expect(localDate("2026-12-17T18:05:00.123Z")).toBe("2026-12-18");
    expect(localTime("2026-12-17T03:05:00Z")).toBe("10:05");
  });
  it("shows a dash for a missing or broken time", () => {
    expect(localDateTime(undefined)).toBe("-");
    expect(localTime("nope")).toBe("-");
  });
});
