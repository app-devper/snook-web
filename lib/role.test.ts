import { describe, expect, it } from "vitest";
import { canManage } from "./role";

describe("canManage", () => {
  it("is for ADMIN and up, as the Snook API checks", () => {
    expect(["SUPER", "ADMIN", "MANAGER", "USER"].map(canManage)).toEqual([true, true, false, false]);
  });
  it("leaves an unknown role to the API, so an ADMIN never loses the buttons silently", () => {
    expect(canManage(null)).toBe(true);
  });
});
