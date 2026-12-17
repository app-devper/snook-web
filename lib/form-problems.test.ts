import { describe, expect, it } from "vitest";
import { closeProblem, expenseProblem, menuItemProblem, orderProblem, paymentProblem, promotionProblem, tableProblem, tabPaymentProblem } from "./form-problems";

describe("orderProblem", () => {
  const item = { price: 20, quantity: 5 };
  it("accepts a whole quantity that is in stock", () => {
    expect(orderProblem({ quantity: 5, discount: 100 }, item)).toBeNull();
  });
  it("refuses what would add stock or raise the bill", () => {
    for (const bad of [{ quantity: -1, discount: 0 }, { quantity: 0, discount: 0 }, { quantity: 1.5, discount: 0 }, { quantity: 1, discount: -5 }, { quantity: 1, discount: 21 }, { quantity: 6, discount: 0 }]) {
      expect(orderProblem(bad, item), JSON.stringify(bad)).toBeTruthy();
    }
    expect(orderProblem({ quantity: 1, discount: 0 }, undefined)).toBeTruthy();
  });
});

describe("payments", () => {
  it("needs an amount, and a name for a Tab", () => {
    expect(paymentProblem({ type: "CASH", amount: 10, note: "" })).toBeNull();
    expect(paymentProblem({ type: "CASH", amount: 0, note: "" })).toBeTruthy();
    expect(paymentProblem({ type: "OUTSTANDING", amount: 10, note: "  " })).toContain("ชื่อลูกค้า");
  });
  it("closing needs the name only when something is left to pay", () => {
    expect(closeProblem({ discount: 0, payType: "OUTSTANDING", payNote: "" }, 10)).toContain("ชื่อลูกค้า");
    expect(closeProblem({ discount: 0, payType: "OUTSTANDING", payNote: "" }, 0)).toBeNull();
    expect(closeProblem({ discount: -1, payType: "CASH", payNote: "" }, 10)).toBeTruthy();
  });
  it("a Tab payment stays within what is owed", () => {
    expect(tabPaymentProblem(50, 50)).toBeNull();
    expect(tabPaymentProblem(51, 50)).toBeTruthy();
    expect(tabPaymentProblem(0, 50)).toBeTruthy();
  });
});

describe("records", () => {
  it("names the missing field", () => {
    expect(tableProblem({ name: " ", ratePerHour: 100 })).toContain("ชื่อ");
    expect(tableProblem({ name: "1", ratePerHour: 0 })).toContain("ราคา");
    expect(menuItemProblem({ name: "น้ำ", category: "", price: 10, costPrice: 0, quantity: 1 })).toContain("หมวดหมู่");
    expect(menuItemProblem({ name: "น้ำ", category: "ก", price: 10, costPrice: 0, quantity: 1.5 })).toContain("จำนวน");
    expect(expenseProblem({ category: "", amount: 10, date: "2026-12-17" })).toContain("หมวดหมู่");
    expect(expenseProblem({ category: "ก", amount: 10, date: "2026-12-17" })).toBeNull();
  });
  it("checks a Promotion's dates and its offer", () => {
    const ok = { name: "โปร", type: "DISCOUNT_PCT", playHours: 0, freeHours: 0, discountPct: 10, discountAmt: 0, startDate: "2026-12-17", endDate: "2026-12-17" };
    expect(promotionProblem(ok)).toBeNull();
    expect(promotionProblem({ ...ok, endDate: "" })).toBeTruthy();
    expect(promotionProblem({ ...ok, endDate: "2026-12-16" })).toBeTruthy();
    expect(promotionProblem({ ...ok, discountPct: 101 })).toBeTruthy();
    expect(promotionProblem({ ...ok, type: "FREE_HOURS", playHours: 2 })).toBeTruthy();
    expect(promotionProblem({ ...ok, type: "DISCOUNT_AMT" })).toBeTruthy();
  });
});
