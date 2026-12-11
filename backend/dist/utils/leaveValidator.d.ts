export interface LeaveRequestRecord {
    id?: string;
    startDate: Date | string;
    endDate: Date | string;
    days: number;
    session?: string | null;
    status: string;
    type?: string | null;
}
export interface HolidayRecord {
    date: Date | string;
    name?: string;
    branchId?: string | null;
    branchName?: string | null;
}
export interface EmployeeValidationInfo {
    id: string;
    employeeCode?: string | null;
    joiningDate?: Date | string | null;
    confirmationStatus?: string | null;
    probationEndDate?: Date | string | null;
    confirmedAt?: Date | string | null;
    branchId?: string | null;
    branch?: string | null;
    weeklyOff?: string | null;
    workingSite?: string | null;
    department?: string | null;
    master?: {
        weeklyOff?: string | null;
        workMode?: string | null;
    } | null;
}
export interface BalanceValidationInfo {
    allocated: number;
    used: number;
    pending: number;
    remaining: number;
    monthlyAccrual?: number;
}
export interface ValidateLeaveInput {
    companyId: string;
    employee: EmployeeValidationInfo;
    type: string;
    startDate: string;
    endDate: string;
    session?: 'full' | 'first_half' | 'second_half' | 'start_half' | 'end_half' | 'both_half' | string;
    startSession?: 'full' | 'first_half' | 'second_half' | string;
    endSession?: 'full' | 'first_half' | 'second_half' | string;
    reason?: string;
    existingLeaves?: LeaveRequestRecord[];
    holidays?: HolidayRecord[];
    balance?: BalanceValidationInfo | null;
    monthlyAccrual?: number;
    sandwichPolicy?: 'block' | 'count_off_days';
    excludeRequestId?: string;
    acceptedCoverages?: Array<{
        id: string;
        startDate: Date | string;
        endDate: Date | string;
        applicantName?: string;
    }>;
    now?: Date;
}
export interface MonthBreakdownItem {
    workingDays: number;
    existingUsed: number;
    existingPending: number;
    totalAfterRequest: number;
    exceedsLimit: boolean;
}
export interface ValidateLeaveResult {
    valid: boolean;
    errorCode?: 'PROBATION_NO_LEAVE' | 'PAST_LEAVE_WINDOW_EXCEEDED' | 'INVALID_DATE_RANGE' | 'NO_WORKING_DAYS_IN_RANGE' | 'OVERLAPPING_LEAVE' | 'SUBSTITUTE_COMMITMENT_CONFLICT' | 'MAX_CONSECUTIVE_DAYS_EXCEEDED' | 'MONTHLY_LEAVE_LIMIT_EXCEEDED' | 'SANDWICH_LEAVE_NOT_ALLOWED' | 'INSUFFICIENT_LEAVE_BALANCE';
    errorMessage?: string;
    isOutdoorDuty: boolean;
    isLwp: boolean;
    calendarDays?: number;
    computedDays: number;
    sandwichedOffDaysCount: number;
    sandwichedOffDays: string[];
    workingDates: string[];
    offDates: Array<{
        date: string;
        reason: 'weekly_off' | 'holiday';
        name?: string;
    }>;
    monthBreakdown: Record<string, MonthBreakdownItem>;
    isAdvanceLeave?: boolean;
    monthsAhead?: number;
    projectedAccrual?: number;
    effectiveRemaining?: number;
}
/**
 * Format a Date or date string to 'YYYY-MM-DD'
 */
export declare function toISODateStr(d: Date | string): string;
/**
 * Add or subtract days from a 'YYYY-MM-DD' string
 */
export declare function addDaysStr(dateStr: string, days: number): string;
/**
 * Helper to identify whether a leave type represents Leave Without Pay (LWP / LOP).
 */
export declare function isLeaveWithoutPay(type?: string | null): boolean;
/**
 * Legacy Sunday checker - kept for backwards compatibility.
 * Prefer `isWeeklyOffForEmployee` for per-employee weekly off resolution.
 */
export declare function isSundayStr(dateStr: string): boolean;
/**
 * Pure function: validate a leave request against CMK policy.
 */
export declare function validateLeaveRequest(input: ValidateLeaveInput): ValidateLeaveResult;
