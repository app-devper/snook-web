import { format, isValid } from "date-fns";

/**
 * The Snook API sends instants in UTC. These show them on this device's clock;
 * date-only fields (an Expense's or Booking's date) are UTC midnight and must
 * be cut as text instead.
 */
function show(instant: string | undefined, pattern: string): string {
  if (!instant) return "-";
  const date = new Date(instant);
  return isValid(date) ? format(date, pattern) : "-";
}

export const localDateTime = (instant?: string): string => show(instant, "yyyy-MM-dd HH:mm");
export const localDate = (instant?: string): string => show(instant, "yyyy-MM-dd");
export const localTime = (instant?: string): string => show(instant, "HH:mm");
