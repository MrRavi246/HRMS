export declare const LATE_GRACE_MINUTES: number;
export declare const EARLY_GRACE_MINUTES: number;
export interface ShiftInfoResolved {
    name: string;
    inTime: string;
    outTime: string;
    inMinutes: number;
    outMinutes: number;
    isResolved: boolean;
}
/**
 * Formats a Date or string into YYYY-MM-DD in Asia/Kolkata timezone
 */
export declare function getISTDateString(date?: Date | string): string;
/**
 * Formats a Date or string into 12-hour "hh:mm AM/PM" in Asia/Kolkata timezone
 */
export declare function getISTTimeString(date?: Date | string): string;
/**
 * Returns total minutes from midnight in Asia/Kolkata timezone
 */
export declare function getISTMinutes(date?: Date | string): number;
/**
 * Normalizes any Date or string to UTC midnight representing the IST calendar day
 */
export declare function getISTDate(date?: Date | string): Date;
/**
 * Parses tolerant time formats ("09:30 AM", "9:30 am", "18:30", "9:30") to minutes from midnight
 */
export declare function parseTimeToMinutes(timeStr?: string | null): number | null;
/**
 * Resolves shift details from shift relation or legacy shift string.
 * Handles both time-range strings like "General Shift (09:30 AM - 06:30 PM)"
 * and name-only references.
 */
export declare function resolveEmployeeShift(shiftEntity?: {
    name?: string | null;
    inTime?: string | null;
    outTime?: string | null;
    workingHours?: string | null;
} | null, legacyShiftString?: string | null): ShiftInfoResolved;
/**
 * Checks whether a holiday applies to a specific employee.
 * Accepts branchId null, branchName in (All, All Branches, empty) and branch name matches (trim, case-insensitive).
 */
export declare function isHolidayForEmployee(holiday: {
    branchId?: string | null;
    branchName?: string | null;
} | null | undefined, employee: {
    branch?: string | null;
    branchId?: string | null;
}): boolean;
/**
 * Computes an employee's daily wage for payroll projections (grossSalary / 30),
 * or returns the active/last-known daily wage rate for daily-wage workers (never inventing a CTC fallback).
 */
export declare function getEmployeeDailyWage(emp: {
    id?: string;
    payType?: string | null;
    designation?: string | null;
    activeDailyWageRate?: number | null;
    salaryStructure?: {
        grossSalary?: number | null;
    } | null;
}, dailyWageMap?: Map<string, number>): number;
/**
 * Whitelist of employee codes that are strictly always counted as present (30/30 days):
 * 1001, 1101, 10022, 112, 111 (including DIR-111 and DIR-112).
 * Replaced the old broad module that checked designations, departments, or roles.
 */
export declare const ALWAYS_PRESENT_EMPLOYEE_CODES: Set<string>;
/** Array form of always-present codes for use in Prisma `notIn` clauses. */
export declare const ALWAYS_PRESENT_CODES_ARRAY: string[];
/**
 * Checks if employee is in the Always Present list (codes 1001, 1101, 10022, 112, 111).
 * These employees are counted as Present by default everyday of the month (30/30).
 */
export declare function isAlwaysPresentEmployee(emp?: {
    employeeCode?: string | null;
    code?: string | null;
    id?: string | null;
    alwaysPresent?: boolean | number | null;
    isAlwaysPresent?: boolean | number | null;
    [key: string]: any;
} | null): boolean;
/**
 * Backward compatibility alias for isAlwaysPresentEmployee.
 */
export declare const isDirectorOrCeo: typeof isAlwaysPresentEmployee;
export type ResolvedAttendanceStatus = 'present' | 'late' | 'half_day' | 'on_leave' | 'outdoor_duty' | 'holiday' | 'weekly_off' | 'absent' | 'not_punched' | 'upcoming' | 'not_employed';
export interface ApprovedPermissionForDay {
    type: 'late_coming' | 'early_going' | string;
    durationMinutes?: number | null;
    status?: string | null;
}
export interface EvaluatePunchStatusInput {
    punchIn?: string | null;
    punchOut?: string | null;
    shift: Pick<ShiftInfoResolved, 'inMinutes' | 'outMinutes'> & {
        workingMinutes?: number;
    };
    approvedPermissions?: ApprovedPermissionForDay[] | null;
    totalProductiveMinutes?: number | null;
    lateGraceMinutes?: number;
    earlyGraceMinutes?: number;
}
export interface EvaluatePunchStatusResult {
    status: 'present' | 'half_day';
    isLateIn: boolean;
    isEarlyOut: boolean;
    lateMinutes: number;
    earlyMinutes: number;
    lateGraceUsed: boolean;
    earlyGraceUsed: boolean;
    isHalfHours: boolean;
}
/**
 * Shared pure punch evaluator for CMK HRMS attendance rules:
 * - Punch-in after shift start + base grace (5 min) -> automatically 'half_day'
 *   UNLESS an approved 'late_coming' 1-hr permission is present, which grants +1 hr extra grace.
 * - Punch-out before shift end (- base early grace, default 0) -> automatically 'half_day'
 *   UNLESS an approved 'early_going' 1-hr permission is present, which grants +1 hr extra grace.
 * - Even with an approved 1-hr permission, exceeding the 1-hr grace window results in 'half_day'.
 * - Working less than half shift duration (e.g. due to long breaks) also results in 'half_day'.
 */
export declare function evaluatePunchStatus(input: EvaluatePunchStatusInput): EvaluatePunchStatusResult;
/**
 * Extracts total productive minutes from an attendance row's metadata JSON or workingHours string.
 */
export declare function extractTotalProductiveMinutesFromRow(row?: {
    regularizationReason?: string | null;
    workingHours?: string | null;
} | null): number | null;
/**
 * Checks if an attendance row represents Official Outdoor Duty (counts as full Present).
 */
export declare function isOutdoorDutyRow(row?: {
    location?: string | null;
    regularizationReason?: string | null;
} | null): boolean;
export interface ResolveDayStatusInput {
    employee: any;
    date: Date | string;
    realRow?: {
        id?: string;
        punchIn?: string | null;
        punchOut?: string | null;
        status?: string | null;
        location?: string | null;
        regularizationStatus?: string | null;
        regularizationReason?: string | null;
        workingHours?: string | null;
        isManualOverride?: boolean | null;
        [key: string]: any;
    } | null;
    approvedLeave?: {
        id?: string;
        type?: string;
        reason?: string | null;
        status?: string;
        [key: string]: any;
    } | null;
    outdoorDuty?: {
        id?: string;
        type?: string;
        reason?: string | null;
        [key: string]: any;
    } | null;
    holiday?: {
        id?: string;
        name?: string;
        branchId?: string | null;
        branchName?: string | null;
        [key: string]: any;
    } | null;
    approvedPermissions?: ApprovedPermissionForDay[] | null;
    isWeeklyOff?: boolean;
    now?: Date | string;
}
export interface DayStatusResult {
    status: ResolvedAttendanceStatus;
    punchIn: string | null;
    punchOut: string | null;
    workingHours: string;
    workedOnOffDay: boolean;
    rowId?: string;
    source?: string;
    location?: string | null;
    leaveType?: string;
    leaveReason?: string;
    holidayName?: string;
    isEmployed: boolean;
    missedPunchOut?: boolean;
}
/**
 * Shared pure resolver with precedence:
 * real punch row > approved leave / Outdoor Duty > holiday > weekly off > (past date: absent; today: not punched yet).
 * Weekly off and holidays for days without a stored row are computed VIRTUALLY at read time, not written.
 */
export declare function resolveDayStatus(input: ResolveDayStatusInput): DayStatusResult;
export interface AttendanceSnapshot {
    date: string;
    asOf: string;
    expected: number;
    present: number;
    late: number;
    halfDay: number;
    onLeave: number;
    outdoorDuty: number;
    holiday: number;
    weeklyOff: number;
    notPunched: {
        yetToStart: number;
        pastShiftStart: number;
    };
    noShiftAssigned: number;
    dailyWorkingPayroll: number;
    dailyWorkingPayrollFormatted: string;
    totalDailyPayrollBudget: number;
    totalDailyPayrollBudgetFormatted: string;
    missingDailyWageWorkers?: number;
    dailyWageNote?: string;
    totalEmployees: number;
    presentCount: number;
    lateCount: number;
    halfDayCount: number;
    absentCount: number;
    onLeaveCount: number;
    outdoorDutyCount: number;
    holidayCount: number;
    weeklyOffCount: number;
    workingEmployeesCount: number;
    pendingRegularizations?: number;
}
export interface ComputeSnapshotInput {
    companyId?: string;
    employees: any[];
    rowsForDate: any[];
    leaves?: any[];
    outdoorDuty?: any[];
    holidays?: any[];
    permissions?: Array<ApprovedPermissionForDay & {
        employeeId: string;
    }>;
    weeklyOff?: boolean | ((emp: any, dateStr: string) => boolean);
    nowIst?: Date | string;
    pendingRegularizations?: number;
    dailyWageMap?: Map<string, number>;
}
/**
 * Shared shift-aware snapshot generator with an injectable clock.
 * Used by GET /attendance/stats, /dashboard/overview, /dashboard/manager and socket broadcast.
 */
export declare function computeAttendanceSnapshot(input: ComputeSnapshotInput): AttendanceSnapshot;
