import { describe, expect, it, vi } from "vitest";
import type { TableSession } from "@/types/snook";
import { closeSession } from "./close-session";

const api = () => {
  const calls: string[] = [];
  return {
    calls,
    createPayment: vi.fn(async () => { calls.push("pay"); }),
    closeTable: vi.fn(async () => { calls.push("close"); return { id: "s1" } as TableSession; }),
  };
};
const bill = { tableCharge: 200, remaining: 150 };
const form = { discount: 0, note: "", payType: "CASH", payNote: "" };

describe("closeSession", () => {
  it("opens a Tab for the unpaid part before closing, because closing alone does not", async () => {
    const a = api();
    await closeSession(a, "s1", bill, { ...form, payType: "OUTSTANDING", payNote: " สมชาย " });
    expect(a.createPayment).toHaveBeenCalledWith({ sessionId: "s1", type: "OUTSTANDING", amount: 150, note: "สมชาย" });
    expect(a.calls).toEqual(["pay", "close"]);
  });
  it("does not close when the Tab could not be opened", async () => {
    const a = api();
    a.createPayment.mockRejectedValueOnce(new Error("down"));
    await expect(closeSession(a, "s1", bill, { ...form, payType: "OUTSTANDING", payNote: "ก" })).rejects.toThrow("down");
    expect(a.closeTable).not.toHaveBeenCalled();
  });
  it("lets Close record every other kind of payment", async () => {
    const a = api();
    await closeSession(a, "s1", bill, { ...form, discount: 20, note: "n" });
    expect(a.createPayment).not.toHaveBeenCalled();
    expect(a.closeTable).toHaveBeenCalledWith("s1", { tableCharge: 200, discount: 20, note: "n", paymentType: "CASH", paymentNote: "" });
  });
  it("opens no Tab when nothing is left to pay", async () => {
    const a = api();
    await closeSession(a, "s1", { tableCharge: 200, remaining: 0 }, { ...form, payType: "OUTSTANDING" });
    expect(a.calls).toEqual(["close"]);
  });
});
