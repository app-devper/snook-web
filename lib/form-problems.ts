import type { Expense, MenuItem, Promotion, Table } from "@/types/snook";

/** Each check returns what to tell the user, or null when the form can be sent. */
type Problem = string | null;

const NEED_CUSTOMER = "กรุณากรอกชื่อลูกค้าที่ค้างชำระ";
const isAmount = (n: number): boolean => Number.isFinite(n) && n > 0;
const isZeroOrMore = (n: number): boolean => Number.isFinite(n) && n >= 0;

export function orderProblem(form: { quantity: number; discount: number }, item: Pick<MenuItem, "price" | "quantity"> | undefined): Problem {
  if (!item) return "กรุณาเลือกเมนู";
  if (!Number.isInteger(form.quantity) || form.quantity < 1) return "จำนวนต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป";
  if (form.quantity > item.quantity) return `สินค้าเหลือ ${item.quantity}`;
  if (!isZeroOrMore(form.discount)) return "ส่วนลดต้องไม่ติดลบ";
  if (form.discount > item.price * form.quantity) return "ส่วนลดมากกว่าราคารายการ";
  return null;
}

export function paymentProblem(form: { type: string; amount: number; note: string }): Problem {
  if (!isAmount(form.amount)) return "กรุณากรอกจำนวนเงิน";
  if (form.type === "OUTSTANDING" && !form.note.trim()) return NEED_CUSTOMER;
  return null;
}

export function closeProblem(form: { discount: number; payType: string; payNote: string }, remaining: number): Problem {
  if (!isZeroOrMore(form.discount)) return "ส่วนลดต้องไม่ติดลบ";
  if (remaining > 0 && form.payType === "OUTSTANDING" && !form.payNote.trim()) return NEED_CUSTOMER;
  return null;
}

export function tabPaymentProblem(amount: number, owed: number): Problem {
  if (!isAmount(amount)) return "กรุณากรอกจำนวนเงิน";
  if (amount > owed) return "จำนวนเงินมากกว่ายอดค้างชำระ";
  return null;
}

export function tableProblem(form: Pick<Table, "name" | "ratePerHour">): Problem {
  if (!form.name.trim()) return "กรุณากรอกชื่อโต๊ะ";
  if (!isAmount(form.ratePerHour)) return "กรุณากรอกราคา/ชั่วโมง";
  return null;
}

export function menuItemProblem(form: Pick<MenuItem, "name" | "category" | "price" | "costPrice" | "quantity">): Problem {
  if (!form.name.trim()) return "กรุณากรอกชื่อรายการ";
  if (!form.category) return "กรุณาเลือกหมวดหมู่";
  if (!isAmount(form.price)) return "กรุณากรอกราคา";
  if (!isZeroOrMore(form.costPrice)) return "ต้นทุนต้องไม่ติดลบ";
  if (!Number.isInteger(form.quantity) || form.quantity < 0) return "จำนวนคงเหลือต้องเป็นจำนวนเต็มและไม่ติดลบ";
  return null;
}

export function expenseProblem(form: Pick<Expense, "category" | "amount" | "date">): Problem {
  if (!form.category.trim()) return "กรุณากรอกหมวดหมู่";
  if (!isAmount(form.amount)) return "กรุณากรอกจำนวนเงิน";
  if (!form.date) return "กรุณาเลือกวันที่";
  return null;
}

type PromotionForm = Pick<Promotion, "name" | "type" | "playHours" | "freeHours" | "discountPct" | "discountAmt" | "startDate" | "endDate">;

export function promotionProblem(form: PromotionForm): Problem {
  if (!form.name.trim()) return "กรุณากรอกชื่อโปรโมชั่น";
  if (form.type === "FREE_HOURS" && !(isAmount(form.playHours) && isAmount(form.freeHours))) return "กรุณากรอกชั่วโมงเล่นและชั่วโมงฟรี";
  if (form.type === "DISCOUNT_PCT" && !(isAmount(form.discountPct) && form.discountPct <= 100)) return "ส่วนลดต้องมากกว่า 0 และไม่เกิน 100%";
  if (form.type === "DISCOUNT_AMT" && !isAmount(form.discountAmt)) return "กรุณากรอกจำนวนส่วนลด";
  if (!form.startDate || !form.endDate) return "กรุณาเลือกวันเริ่มและวันสิ้นสุด";
  if (form.endDate < form.startDate) return "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม";
  return null;
}
