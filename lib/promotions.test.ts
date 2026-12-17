import { describe, expect, it } from "vitest";
import type { Promotion } from "@/types/snook";
import { offeredPromotions } from "./promotions";

const promo = (over: Partial<Promotion>): Promotion => ({
  id: "p", name: "โปร", description: "", type: "DISCOUNT_AMT", playHours: 0, freeHours: 0, discountPct: 0, discountAmt: 10,
  tableTypes: [], startDate: "2026-12-17T00:00:00Z", endDate: "2026-12-17T00:00:00Z", status: "ACTIVE", createdDate: "", ...over,
});
const ids = (list: Promotion[]) => list.map((p) => p.id);

describe("offeredPromotions", () => {
  it("offers a one-day Promotion the whole day", () => {
    expect(offeredPromotions([promo({})], "VIP", ["2026-12-17"])).toHaveLength(1);
  });
  it("leaves out days before the start and after the end", () => {
    expect(offeredPromotions([promo({})], "VIP", ["2026-12-16"])).toEqual([]);
    expect(offeredPromotions([promo({})], "VIP", ["2026-12-18"])).toEqual([]);
  });
  it("still offers it after midnight to a Session opened on its last day", () => {
    expect(offeredPromotions([promo({})], "VIP", ["2026-12-18", "2026-12-17"])).toHaveLength(1);
  });
  it("keeps to the Table Type and to active Promotions", () => {
    const list = [promo({ id: "vip", tableTypes: ["VIP"] }), promo({ id: "std", tableTypes: ["STANDARD"] }), promo({ id: "off", status: "INACTIVE" }),
      promo({ id: "any", tableTypes: null as unknown as string[] })];
    expect(ids(offeredPromotions(list, "VIP", ["2026-12-17"]))).toEqual(["vip", "any"]);
  });
});
