import type { Promotion } from "@/types/snook";

/**
 * The Promotions a Session may take, on any of `days` (yyyy-MM-dd). Worked out
 * here because the API's /promotions/active ends the last day at UTC midnight,
 * which is 07:00 in Thailand, and never returns a one-day Promotion.
 */
export function offeredPromotions(promotions: Promotion[], tableType: string, days: string[]): Promotion[] {
  return promotions.filter((p) => {
    if (p.status !== "ACTIVE") return false;
    if (p.tableTypes?.length && !p.tableTypes.includes(tableType)) return false;
    const first = p.startDate.slice(0, 10);
    const last = p.endDate.slice(0, 10);
    return days.some((day) => first <= day && day <= last);
  });
}
