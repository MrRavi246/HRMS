export interface EmployeeWithLifecycle {
    id: string;
    employeeCode?: string;
    status: string;
    joiningDate?: Date | string | null;
    dateOfJoining?: Date | string | null;
    updatedAt?: Date | string;
    user?: {
        status?: string | null;
        [key: string]: any;
    } | null;
    lifecycleEvents?: Array<{
        eventType: string;
        effectiveDate?: Date | string;
        eventDate?: Date | string;
        createdAt?: Date | string;
        newValue?: any;
        reason?: string | null;
    }>;
}
export interface EmployeeExitInfo {
    employeeId: string;
    employeeCode?: string;
    status: string;
    isActive: boolean;
    exitType?: 'resignation' | 'termination' | 'other';
    rawExitDate: Date | null;
    joinDate?: Date | null;
    lastShownDate: Date | null;
    exitMonth: number | null;
    exitYear: number | null;
    isLegacy: boolean;
}
/**
 * Normalizes any Date or string to UTC midnight representing the IST calendar day
 */
export declare function normalizeToISTMidnight(date: Date | string | null | undefined): Date | null;
/**
 * Parses month input (e.g. "October", "oct", "10", or 0-11 number) into 0-indexed month (0 = January)
 */
export declare function parseMonthToZeroIndex(month: string | number | undefined | null): number;
/**
 * Returns the effective exit date (IST-normalized UTC-midnight Date) or null for active employees
 * or if the exit date falls after the queried window.
 */
export declare function getExitDate(employee: EmployeeWithLifecycle | null | undefined, lifecycleEvents?: any[], queriedWindowEnd?: Date | string): Date | null;
/**
 * Returns full exit calculation metadata according to business rules
 */
export declare function resolveEmployeeExitInfo(employee: EmployeeWithLifecycle | null | undefined): EmployeeExitInfo;
/**
 * Evaluates whether the employee should have attendance/data on a specific IST calendar date
 */
export declare function isEmployedOn(employeeOrInfo: EmployeeWithLifecycle | EmployeeExitInfo | null | undefined, targetDate: Date | string): boolean;
export interface EmploymentWindowForMonth {
    firstPaidDay: number;
    lastPaidDay: number;
    employedDays: number;
    isEmployedInMonth: boolean;
    totalDaysInMonth: number;
    unworkedDays: number;
    isJoinMonth: boolean;
    isExitMonth: boolean;
    joinDate: Date | null;
    exitDate: Date | null;
}
/**
 * Calculates the exact employment and paid window for a specific month & year,
 * taking into account both joiningDate and exitDate.
 *
 * - Exit day is inclusive (the last paid day).
 * - Pre-joining days and post-exit days are unworked/unpaid days.
 */
export declare function getEmploymentWindowForMonth(employee: (EmployeeWithLifecycle & {
    joiningDate?: Date | string | null;
    dateOfJoining?: Date | string | null;
}) | null | undefined, month: string | number, year: number): EmploymentWindowForMonth;
/**
 * Evaluates whether an employee should appear in monthly payroll or summary for month & year.
 * Terminated/Resigned: month <= exit month (exit month is still generated/prorated; later months excluded)
 */
export declare function isEmployedInMonth(employeeOrInfo: (EmployeeWithLifecycle & {
    joiningDate?: Date | string | null;
    dateOfJoining?: Date | string | null;
}) | EmployeeExitInfo | null | undefined, month: string | number, year: number): boolean;
/**
 * Returns a Prisma WHERE clause fragment to query employees who could have data in [rangeStart, rangeEnd].
 * Active employees OR non-active employees whose updatedAt/effective exit might overlap the window.
 */
export declare function employedInRangeWhere(rangeStart: Date, rangeEnd: Date): {
    OR: ({
        status: {
            in: string[];
        };
        updatedAt?: undefined;
    } | {
        status: {
            in: string[];
        };
        updatedAt: {
            gte: Date;
        };
    })[];
};
export type PayrollEligibilityCategory = 'eligible_active' | 'resigned_before_period' | 'resigned_during_period' | 'resigned_after_period' | 'terminated' | 'completed_fnf' | 'pending_fnf' | 'requires_hr_review';
export interface PayrollEligibilityResult {
    category: PayrollEligibilityCategory;
    isEligibleForRegularPayroll: boolean;
    resignationDate: string | null;
    lastWorkingDate: string | null;
    fnfStatus: 'none' | 'pending' | 'completed';
    reason: string;
}
/**
 * Evaluates an employee's payroll eligibility for a given month/year based on
 * actual last working date, resignation/termination lifecycle events, and F&F status.
 */
export declare function resolvePayrollEligibility(employee: EmployeeWithLifecycle | null | undefined, month: string | number, year: number): PayrollEligibilityResult;
