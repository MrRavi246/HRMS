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
    confirmationStatus?: string | null;
    probationEndDate?: Date | string | null;
    confirmedAt?: Date | string | null;
    branchId?: string | null;
    branch?: string | null;
}
export interface BalanceValidationInfo {
    allocated: number;
    used: number;
    pending: number;
    remaining: number;
}
export interface ValidateLeaveInput {
    companyId: string;
    employee: EmployeeValidationInfo;
    type: string;
    startDate: string;
    endDate: string;
    session?: 'full' | 'first_half' | 'second_half' | string;
    reason?: string;
    existingLeaves?: LeaveRequestRecord[];
    holidays?: HolidayRecord[];
    balance?: BalanceValidationInfo | null;
    sandwichPolicy?: 'block' | 'count_off_days';
    excludeRequestId?: string;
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
    errorCode?: 'PROBATION_NO_LEAVE' | 'INVALID_DATE_RANGE' | 'NO_WORKING_DAYS_IN_RANGE' | 'OVERLAPPING_LEAVE' | 'MONTHLY_LEAVE_LIMIT_EXCEEDED' | 'SANDWICH_LEAVE_NOT_ALLOWED' | 'INSUFFICIENT_LEAVE_BALANCE';
    errorMessage?: string;
    isOutdoorDuty: boolean;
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
 * Returns true if date is Sunday
 */
export declare function isSundayStr(dateStr: string): boolean;
/**
 * Pure function: validate a leave request against CMK policy.
 */
export declare function validateLeaveRequest(input: ValidateLeaveInput): ValidateLeaveResult;
