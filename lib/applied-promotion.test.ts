import { describe, expect, it } from "vitest";
import type { Promotion } from "@/types/snook";
import { readAppliedPromotion } from "./applied-promotion";

const failing = (status?: number) => async (): Promise<Promotion> => {
  throw Object.assign(new Error("x"), { isAxiosError: true, response: status ? { status } : undefined });
};

describe("readAppliedPromotion", () => {
  it("is null without a Promotion, or when it was deleted", async () => {
    expect(await readAppliedPromotion(failing(500), undefined)).toBeNull();
    expect(await readAppliedPromotion(failing(400), "p1")).toBeNull();
  });
  it("fails when it could not be read, so no wrong Bill is quoted", async () => {
    await expect(readAppliedPromotion(failing(503), "p1")).rejects.toThrow();
    await expect(readAppliedPromotion(failing(), "p1")).rejects.toThrow();
  });
});
