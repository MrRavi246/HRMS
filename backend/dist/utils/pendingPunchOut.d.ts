/**
 * pendingPunchOut.ts
 *
 * Pure helper functions for deriving "Pending Punch Out" state from an attendance row.
 * No Prisma / no side effects — safe to unit-test without a database.
 *
 * IST boundary note: all date/time comparisons use IST (Asia/Kolkata, UTC+05:30).
 * The shift end time comes from resolveEmployeeShift() in facePunchRules.ts.
 * Fallback: if employee has no shift entity, the legacy shift string is used;
 * if that is also absent, resolveEmployeeShift() already falls back to
 * the company default or 09:30 AM – 06:30 PM and logs a warning.
 */
export type PunchStateValue = 'not_punched' | 'working' | 'pending_punch_out' | 'completed' | 'missed_punch_out';
export interface PunchStateResult {
    state: PunchStateValue;
    /** Human-readable shift end label e.g. "06:30 PM". Null if no shift data. */
    shiftEndLabel: string | null;
    /** Raw shift end minutes from midnight. Null if no shift data. */
    shiftEndMinutes: number | null;
}
/**
 * Derives the current punch state for a single attendance row.
 *
 * @param row - Minimal attendance row fields needed for the computation.
 * @param shiftOutTime - The shift's outTime string (e.g. "06:30 PM" or "18:30").
 *   Pass null/undefined to fall back to the hardcoded default (06:30 PM = 1110m).
 *   Fallback mirrors the resolveEmployeeShift() default (09:30 AM – 06:30 PM).
 * @param nowIst - The current wall-clock Date (server UTC; IST conversion done inside).
 *   In tests you can pass a fixed Date to simulate different times of day.
 * @param isToday - Whether `row.date` is today's IST date.
 *   Pass false for historical rows so they never enter 'pending_punch_out'.
 */
export declare function getPunchState(row: {
    punchIn?: string | null;
    punchOut?: string | null;
    missedPunchOut?: boolean;
} | null | undefined, shiftOutTime: string | null | undefined, nowIst: Date, isToday: boolean): PunchStateResult;
/**
 * Returns a formatted 12-hour label for a shift's outTime string.
 * e.g. "18:30" → "06:30 PM", "06:30 PM" → "06:30 PM".
 * Falls back to "06:30 PM" if unparseable.
 */
export declare function formatShiftEndLabel(outTimeStr?: string | null): string;
export declare function getISTDateString(date?: Date): string;
export declare function getISTMidnight(date?: Date): Date;
