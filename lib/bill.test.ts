import { describe, expect, it } from "vitest";
import type { Promotion, TableSessionDetail } from "@/types/snook";
import { billOf, playedMinutes, tableChargeFor } from "./bill";

const START = Date.parse("2026-12-17T10:00:00Z");
const at = (minutes: number) => START + minutes * 60_000;

const session = (over: Partial<TableSessionDetail> = {}): TableSessionDetail => ({
  id: "s1", tableId: "t1", tableName: "โต๊ะ 1", tableType: "STANDARD", ratePerHour: 100,
  status: "ACTIVE", startTime: "2026-12-17T10:00:00Z", totalPausedMins: 0, durationMins: 0,
  tableCharge: 0, foodTotal: 0, discount: 0, promotionName: "", promotionDiscount: 0,
  grandTotal: 0, note: "", createdDate: "2026-12-17T10:00:00Z", orders: [], payments: [], ...over,
});
const promo = (over: Partial<Promotion>): Promotion => ({
  id: "p1", name: "โปร", description: "", type: "DISCOUNT_AMT", playHours: 0, freeHours: 0,
  discountPct: 0, discountAmt: 0, tableTypes: [], startDate: "", endDate: "", status: "ACTIVE", createdDate: "", ...over,
});
const order = (total: number) => ({ id: "o", sessionId: "s1", menuItemId: "m", name: "น้ำ", price: total, costPrice: 0, quantity: 1, discount: 0, total, createdDate: "" });
const payment = (amount: number) => ({ id: "y", sessionId: "s1", type: "CASH", amount, note: "", createdDate: "" });

describe("playedMinutes", () => {
  it("leaves out paused minutes", () => {
    expect(playedMinutes(session({ totalPausedMins: 15 }), at(90))).toBe(75);
  });
  it("stops at the pause that is under way", () => {
    expect(playedMinutes(session({ status: "PAUSED", pausedAt: "2026-12-17T10:30:00Z" }), at(90))).toBe(30);
  });
  it("is never negative", () => {
    expect(playedMinutes(session(), at(-5))).toBe(0);
  });
});

describe("tableChargeFor", () => {
  it("charges started hours with a one-hour minimum", () => {
    expect([1, 60, 61, 120, 121].map((m) => tableChargeFor(m, 100))).toEqual([100, 100, 200, 200, 300]);
  });
});

describe("billOf", () => {
  it("works out an open Session, whose stored amounts are still zero", () => {
    const bill = billOf(session({ orders: [order(50)], payments: [payment(100)] }), null, at(90));
    expect(bill).toMatchObject({ hours: 2, tableCharge: 200, foodTotal: 50, grandTotal: 250, paid: 100, remaining: 150, overpaid: 0 });
  });
  it("takes free hours once they are played, not as they stood when the Promotion was applied", () => {
    const s = session({ promotionId: "p1", promotionDiscount: 0 });
    const p = promo({ type: "FREE_HOURS", playHours: 2, freeHours: 1 });
    expect(billOf(s, p, at(60)).promotionDiscount).toBe(0);
    expect(billOf(s, p, at(130))).toMatchObject({ tableCharge: 300, promotionDiscount: 100, grandTotal: 200 });
  });
  it("takes a percentage off the table charge only", () => {
    const s = session({ promotionId: "p1", orders: [order(50)] });
    expect(billOf(s, promo({ type: "DISCOUNT_PCT", discountPct: 10 }), at(90))).toMatchObject({ promotionDiscount: 20, grandTotal: 230 });
  });
  it("keeps the stored discount when the Promotion cannot be read", () => {
    expect(billOf(session({ promotionId: "p1", promotionDiscount: 30 }), null, at(30)).promotionDiscount).toBe(30);
  });
  it("never goes below zero and says what was overpaid", () => {
    expect(billOf(session({ payments: [payment(150)] }), null, at(30), 500)).toMatchObject({ grandTotal: 0, remaining: 0, overpaid: 150 });
  });
  it("uses what was stored once the Session is closed", () => {
    const closed = session({ status: "CLOSED", durationMins: 61, tableCharge: 200, foodTotal: 20, discount: 10, promotionDiscount: 5, grandTotal: 205, payments: [payment(205)] });
    expect(billOf(closed, promo({ discountAmt: 99 }), at(9999))).toMatchObject({ playedMins: 61, tableCharge: 200, promotionDiscount: 5, discount: 10, grandTotal: 205, remaining: 0 });
  });
});
