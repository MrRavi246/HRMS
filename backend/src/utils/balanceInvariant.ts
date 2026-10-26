/**
 * Balance Invariant Utility
 * Invariant for every LeaveBalance row at all times:
 *   remaining = allocated - used - pending
 */

export interface BalanceLike {
  allocated: number;
  used: number;
  pending: number;
  remaining: number;
}

export const INVARIANT_EPSILON = 0.001;

/**
 * Returns true if the balance satisfies remaining = allocated - used - pending within float epsilon.
 */
export function checkBalanceInvariant(b: BalanceLike): boolean {
  const expectedRemaining = b.allocated - b.used - b.pending;
  return Math.abs(b.remaining - expectedRemaining) < INVARIANT_EPSILON;
}

/**
 * Throws an Error if the balance violates the invariant.
 */
export function assertBalanceInvariant(b: BalanceLike, context?: string): void {
  const expectedRemaining = b.allocated - b.used - b.pending;
  if (Math.abs(b.remaining - expectedRemaining) >= INVARIANT_EPSILON) {
    const ctxMsg = context ? ` [${context}]` : '';
    throw new Error(
      `LEAVE_BALANCE_INVARIANT_VIOLATION${ctxMsg}: remaining (${b.remaining}) must equal allocated (${b.allocated}) - used (${b.used}) - pending (${b.pending}) = ${expectedRemaining}`
    );
  }
}
