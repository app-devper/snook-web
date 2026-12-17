import type { Promotion, TableSession, TableSessionDetail } from "@/types/snook";

const MINUTE_MS = 60_000;
/** The least time a Session is charged for. */
const MINIMUM_CHARGED_MINUTES = 60;

export interface Bill {
  playedMins: number;
  hours: number;
  tableCharge: number;
  foodTotal: number;
  promotionDiscount: number;
  discount: number;
  grandTotal: number;
  paid: number;
  remaining: number;
  /** What the hall owes back when more was paid than the Bill came to. */
  overpaid: number;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Chargeable minutes up to `now`; a pause under way stops the clock. */
export function playedMinutes(session: TableSession, now: number): number {
  const until = session.status === "PAUSED" && session.pausedAt ? Date.parse(session.pausedAt) : now;
  return Math.max(0, (until - Date.parse(session.startTime)) / MINUTE_MS - (session.totalPausedMins || 0));
}

function chargedHours(minutes: number): number {
  const hours = Math.max(minutes, MINIMUM_CHARGED_MINUTES) / 60;
  return Math.ceil(Math.round(hours * 1e6) / 1e6);
}

/** Started hours at the rate, as snook-api's tableChargeFor works it out. */
export function tableChargeFor(minutes: number, ratePerHour: number): number {
  return round2(chargedHours(minutes) * ratePerHour);
}

/** The Promotion's discount as Close will work it out, not as it stood when applied. */
function promotionDiscountFor(promotion: Promotion, playedMins: number, tableCharge: number, ratePerHour: number): number {
  switch (promotion.type) {
    case "FREE_HOURS":
      return promotion.playHours > 0 && playedMins / 60 >= promotion.playHours ? round2(promotion.freeHours * ratePerHour) : 0;
    case "DISCOUNT_PCT":
      return round2((tableCharge * promotion.discountPct) / 100);
    case "DISCOUNT_AMT":
      return round2(promotion.discountAmt);
    default:
      return 0;
  }
}

/**
 * The Session's Bill. An open Session stores zero for its amounts until Close,
 * so they are worked out here; a closed one shows what was stored.
 * `promotion` is the applied Promotion, or null when it cannot be read: the API
 * then keeps the stored discount, and so does this.
 */
export function billOf(session: TableSessionDetail, promotion: Promotion | null, now: number, discount = session.discount): Bill {
  const paid = round2((session.payments ?? []).reduce((sum, p) => sum + p.amount, 0));
  if (session.status === "CLOSED") {
    return {
      playedMins: session.durationMins,
      hours: chargedHours(session.durationMins),
      tableCharge: session.tableCharge,
      foodTotal: session.foodTotal,
      promotionDiscount: session.promotionDiscount,
      discount: session.discount,
      grandTotal: session.grandTotal,
      ...settle(session.grandTotal, paid),
    };
  }
  const playedMins = playedMinutes(session, now);
  const tableCharge = tableChargeFor(playedMins, session.ratePerHour);
  const foodTotal = round2((session.orders ?? []).reduce((sum, o) => sum + o.total, 0));
  const promotionDiscount = session.promotionId && promotion
    ? promotionDiscountFor(promotion, playedMins, tableCharge, session.ratePerHour)
    : session.promotionDiscount;
  const grandTotal = round2(Math.max(0, tableCharge + foodTotal - discount - promotionDiscount));
  return { playedMins, hours: chargedHours(playedMins), tableCharge, foodTotal, promotionDiscount, discount, grandTotal, ...settle(grandTotal, paid) };
}

function settle(grandTotal: number, paid: number): Pick<Bill, "paid" | "remaining" | "overpaid"> {
  return { paid, remaining: round2(Math.max(0, grandTotal - paid)), overpaid: round2(Math.max(0, paid - grandTotal)) };
}

/** Minutes as h:mm. */
export function clock(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(Math.floor(minutes % 60)).padStart(2, "0")}`;
}
