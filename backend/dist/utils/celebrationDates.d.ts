/**
 * Pure date calculation utilities for upcoming celebrations (Birthdays, Work Anniversaries, Marriage Anniversaries).
 * Fully timezone-safe for IST (Asia/Kolkata), zero database dependencies.
 */
export interface IstDate {
    year: number;
    month: number;
    day: number;
    dateStr: string;
}
export interface NextOccurrenceResult {
    nextDate: string;
    daysAway: number;
    targetYear: number;
    celebrationDay: number;
    celebrationMonth: number;
}
/**
 * Returns today's date in IST (Asia/Kolkata).
 */
export declare function getIstToday(now?: Date): IstDate;
/**
 * Checks if a given year is a leap year.
 */
export declare function isLeapYear(year: number): boolean;
/**
 * Computes the next occurrence of a month/day event relative to IST today.
 * Handles:
 * - December to January year rollover
 * - Feb 29 leap years (celebrated on Feb 28 in non-leap years)
 * - Occurrences already passed this year (advances to next year)
 * - Today (daysAway = 0)
 * - Tomorrow (daysAway = 1)
 *
 * @param month 1-indexed month (1 = Jan, 12 = Dec)
 * @param day 1-indexed day (1-31)
 * @param todayIst Current IST date components
 */
export declare function getNextOccurrence(month: number, day: number, todayIst: {
    year: number;
    month: number;
    day: number;
}): NextOccurrenceResult;
/**
 * Computes the full elapsed years between a start date and the next occurrence date.
 */
export declare function yearsCompleted(startDate: Date | string, nextOccurrence: string | {
    targetYear: number;
}): number;
/**
 * Safely extracts month and day (1-indexed) from Date or string format.
 */
export declare function parseMonthDay(raw: Date | string | null | undefined): {
    month: number;
    day: number;
    year?: number;
} | null;
