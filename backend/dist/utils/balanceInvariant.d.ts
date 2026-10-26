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
export declare const INVARIANT_EPSILON = 0.001;
/**
 * Returns true if the balance satisfies remaining = allocated - used - pending within float epsilon.
 */
export declare function checkBalanceInvariant(b: BalanceLike): boolean;
/**
 * Throws an Error if the balance violates the invariant.
 */
export declare function assertBalanceInvariant(b: BalanceLike, context?: string): void;
