/** The roles snook-api lets change Tables, the menu, Promotions and Hall Settings, or delete an Expense. */
const MANAGING_ROLES = ["SUPER", "ADMIN"];

/**
 * False only for a role known to be too low. It is unknown when UM could not be
 * asked; the API still refuses, and says why.
 */
export function canManage(role: string | null): boolean {
  return role === null || MANAGING_ROLES.includes(role);
}
