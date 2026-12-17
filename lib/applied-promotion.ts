import type { Promotion } from "@/types/snook";

/**
 * The Promotion applied to a Session, or null when there is none or it was
 * deleted (the API answers 400), in which case Close keeps the stored discount.
 * Any other failure is thrown: the Bill would be quoted without the discount.
 */
export async function readAppliedPromotion(
  read: (id: string) => Promise<Promotion>,
  promotionId: string | undefined,
): Promise<Promotion | null> {
  if (!promotionId) return null;
  try {
    return await read(promotionId);
  } catch (error: unknown) {
    if ((error as { response?: { status?: number } }).response?.status === 400) return null;
    throw error;
  }
}
