import { describe, expect, it } from "vitest";
import { apiErrorMessage, signInFailure } from "./api-error";

const refused = (status: number, data?: unknown) => Object.assign(new Error("x"), { isAxiosError: true, response: { status, data } });

describe("apiErrorMessage", () => {
  it("shows the reason the Snook API or UM gives", () => {
    expect(apiErrorMessage(refused(400, { errcode: "TO-400-002", error: "insufficient stock" }), "x")).toBe("insufficient stock");
    expect(apiErrorMessage(refused(400, { code: "UM-400-001", message: "username taken" }), "x")).toBe("username taken");
  });
  it("uses the fallback when there is no reason", () => {
    expect(apiErrorMessage(refused(502, "<html>"), "ไม่สำเร็จ")).toBe("ไม่สำเร็จ");
  });
  it("says what a missing permission and no connection are", () => {
    expect(apiErrorMessage(refused(403, { error: "don't have permission" }), "x")).toContain("สิทธิ์");
    expect(apiErrorMessage(Object.assign(new Error("Network Error"), { isAxiosError: true }), "x")).toContain("เชื่อมต่อ");
  });
});

describe("signInFailure", () => {
  it("tells a wrong password, too many attempts and an outage apart", () => {
    const texts = [401, 429, 503].map((s) => signInFailure(refused(s)));
    expect(new Set(texts).size).toBe(3);
    expect(texts[0]).toContain("รหัสผ่าน");
  });
});
