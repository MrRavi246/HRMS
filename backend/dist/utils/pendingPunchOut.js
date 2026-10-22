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
import { parseTimeToMinutesTolerant, formatMinutesTo12Hour, getISTMinutesFromMidnight } from './facePunchRules.js';
// ---------------------------------------------------------------------------
// Core helper
// ---------------------------------------------------------------------------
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
export function getPunchState(row, shiftOutTime, nowIst, isToday) {
    // Resolve shift end label
    // Default: 06:30 PM (1110 minutes from midnight) — same as resolveEmployeeShift() fallback
    const defaultOutMinutes = 18 * 60 + 30; // 1110
    const parsedOutMinutes = parseTimeToMinutesTolerant(shiftOutTime ?? null);
    const shiftEndMinutes = parsedOutMinutes !== null ? parsedOutMinutes : defaultOutMinutes;
    const shiftEndLabel = formatMinutesTo12Hour(shiftEndMinutes);
    // Null / empty row → not punched
    if (!row || !row.punchIn || row.punchIn.trim() === '' || row.punchIn === '--:--') {
        return { state: 'not_punched', shiftEndLabel, shiftEndMinutes };
    }
    // Already completed
    if (row.punchOut && row.punchOut.trim() !== '' && row.punchOut !== '--:--') {
        return { state: 'completed', shiftEndLabel, shiftEndMinutes };
    }
    // Historical row with missedPunchOut flag
    if (!isToday && row.missedPunchOut) {
        return { state: 'missed_punch_out', shiftEndLabel, shiftEndMinutes };
    }
    // Today's open punch-in — decide working vs pending
    if (isToday) {
        const nowMinutes = getISTMinutesFromMidnight(nowIst);
        // pending_punch_out when now > shiftEnd (including any reasonable overtime window)
        if (nowMinutes > shiftEndMinutes) {
            return { state: 'pending_punch_out', shiftEndLabel, shiftEndMinutes };
        }
        return { state: 'working', shiftEndLabel, shiftEndMinutes };
    }
    // Historical open row without the missedPunchOut flag (edge-case: catch-up job hasn't run yet)
    return { state: 'missed_punch_out', shiftEndLabel, shiftEndMinutes };
}
// ---------------------------------------------------------------------------
// Convenience: derive shiftEndLabel from shift outTime string
// ---------------------------------------------------------------------------
/**
 * Returns a formatted 12-hour label for a shift's outTime string.
 * e.g. "18:30" → "06:30 PM", "06:30 PM" → "06:30 PM".
 * Falls back to "06:30 PM" if unparseable.
 */
export function formatShiftEndLabel(outTimeStr) {
    const minutes = parseTimeToMinutesTolerant(outTimeStr ?? null);
    return formatMinutesTo12Hour(minutes !== null ? minutes : 18 * 60 + 30);
}
// ---------------------------------------------------------------------------
// Helper: get today's IST date string (YYYY-MM-DD) from any UTC Date
// ---------------------------------------------------------------------------
export function getISTDateString(date = new Date()) {
    return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}
// ---------------------------------------------------------------------------
// Helper: get IST midnight boundary (as UTC Date) for any UTC Date
// ---------------------------------------------------------------------------
export function getISTMidnight(date = new Date()) {
    const str = date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const [y, m, d] = str.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
}
