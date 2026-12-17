import type { TableSession } from "@/types/snook";
import type { Bill } from "./bill";

export interface CloseForm {
  discount: number;
  note: string;
  payType: string;
  payNote: string;
}

interface CloseApi {
  createPayment(data: { sessionId: string; type: string; amount: number; note?: string }): Promise<unknown>;
  closeTable(sessionId: string, data: { tableCharge: number; discount: number; note: string; paymentType: string; paymentNote: string }): Promise<TableSession>;
}

/**
 * Closes a Session. Leaving the rest unpaid records that payment first: the API
 * opens a Tab only for a payment it is sent, not for the one Close adds itself.
 * If closing then fails, the payment is on the Session and a retry finds
 * nothing left to pay.
 */
export async function closeSession(
  api: CloseApi,
  sessionId: string,
  bill: Pick<Bill, "tableCharge" | "remaining">,
  form: CloseForm,
): Promise<TableSession> {
  const payNote = form.payNote.trim();
  if (form.payType === "OUTSTANDING" && bill.remaining > 0) {
    await api.createPayment({ sessionId, type: "OUTSTANDING", amount: bill.remaining, note: payNote });
  }
  return api.closeTable(sessionId, {
    tableCharge: bill.tableCharge,
    discount: form.discount,
    note: form.note,
    paymentType: form.payType,
    paymentNote: payNote,
  });
}
