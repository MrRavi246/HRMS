export type WorkerPayType = 'monthly' | 'daily_wage';
export type WorkerPayTypeSource = 'auto' | 'manual';
export type WorkerPresentOnHolidayPolicy = 'pay_wage' | 'unpaid_holiday';
export type WorkerLatePenaltyMode = 'every_n_lates' | 'per_late' | 'none';
export type WorkerLateHandlingOverride = 'present' | 'half_day' | 'every_n_lates' | 'company_default';
export interface WorkerLatePenaltyPolicy {
    mode: WorkerLatePenaltyMode;
    n: number;
    penaltyDays: number;
}
export interface CompanyWorkerPolicy {
    WORKER_JOB_ROLES: string[];
    WORKER_PRESENT_ON_HOLIDAY: WorkerPresentOnHolidayPolicy;
    WORKER_WEEKLY_OFF_PAID: boolean;
    WORKER_PAY_WEEKLY_OFF_WORK: boolean;
    WORKER_PAID_LEAVE: boolean;
    WORKER_LATE_PENALTY: WorkerLatePenaltyPolicy;
    WORKER_LATE_POLICY_CONFIRMED: boolean;
    WORKER_DEFAULT_APPLY_PF: boolean;
    WORKER_DEFAULT_APPLY_ESIC: boolean;
    WORKER_DEFAULT_APPLY_PT: boolean;
}
export declare const DEFAULT_WORKER_POLICY: CompanyWorkerPolicy;
export declare const MAX_DAILY_WAGE_RATE = 100000;
export declare function getCurrentISTPeriodKey(clock?: Date): string;
export declare function getPreviousPeriodKey(periodKey: string): string;
export declare function getNextPeriodKey(periodKey: string): string;
export declare function formatPeriodKeyToMonthLabel(periodKey: string): string;
export declare function normalizeRoleToken(role?: string | null): string;
export declare function toSingularRoleToken(normalized: string): string;
/**
 * Matches an Employee.designation against configured WORKER_JOB_ROLES
 * case-insensitively after trimming and normalizing singular/plural forms.
 */
export declare function doesDesignationMatchWorkerRoles(designation?: string | null, workerRoles?: string[]): boolean;
/**
 * Resolves employee pay type for a target YYYY-MM period using EmployeePayTypeHistory
 * (latest row with effectiveFromMonth <= periodKey), falling back to Employee.payType.
 */
export declare function resolveEffectivePayTypeForMonth(employee: {
    payType?: string | null;
    payTypeSource?: string | null;
    payTypeHistories?: Array<{
        payType: string;
        effectiveFromMonth: string;
        createdAt?: Date | string;
    }>;
}, periodKey: string): WorkerPayType;
export interface DailyWageDeductionItem {
    code: 'pf' | 'esic' | 'pt' | 'diwali_bonus' | 'loan_emi';
    label: string;
    amount: number;
    basis?: string;
}
export interface DailyWageWarningItem {
    code: 'MISSING_WAGE' | 'INVALID_WAGE' | 'MISSED_PUNCH_OUT' | 'MONTH_IN_PROGRESS' | 'PENDING_REGULARIZATION' | 'UNRESOLVED_LATE_POLICY';
    message: string;
    dates?: string[];
}
export interface DailyWageDayLog {
    date: string;
    classification: 'present' | 'late' | 'half_day' | 'outdoor_duty' | 'worked_on_holiday' | 'worked_on_weekly_off' | 'holiday' | 'weekly_off' | 'on_leave' | 'absent' | 'upcoming' | 'not_employed';
    credit: number;
    missedPunchOut?: boolean;
    lateClearedByPermission?: boolean;
    note?: string;
}
export interface DailyWageBreakdown {
    present: number;
    late: number;
    lateMarks: number;
    lateClearedByPermission: number;
    latePenaltyDays: number;
    latePenaltyMode: WorkerLatePenaltyMode;
    latePenaltyN: number;
    latePenaltyPerCut: number;
    halfDays: number;
    outdoorDuty: number;
    holidays: number;
    workedOnHoliday: number;
    weeklyOffs: number;
    workedOnWeeklyOff: number;
    leave: number;
    paidLeave: number;
    absent: number;
    upcomingDays: number;
    employedDays: number;
    totalDaysInMonth: number;
    missedPunchOut: number;
    missedPunchOutDates: string[];
    workedOnHolidayDates: string[];
    workedOnWeeklyOffDates: string[];
    lateDates: string[];
    policySnapshot: CompanyWorkerPolicy & {
        effectiveLateHandling: WorkerLateHandlingOverride;
    };
}
export interface PlannedLoanRecovery {
    loanId: string;
    monthlyEmi: number;
    effectiveBalance: number;
    recoveredAmount: number;
    status: 'recovered' | 'deferred' | 'skipped_zero_earned' | 'already_completed';
}
export interface DailyWageCalcResult {
    employeeId: string;
    employeeCode: string;
    periodKey: string;
    ratePerDay: number;
    wageMissing: boolean;
    canGenerate: boolean;
    dayCredits: number;
    paidDays: number;
    earned: number;
    pf: number;
    esic: number;
    pt: number;
    diwaliBonusDeduction: number;
    loanEmi: number;
    loanStatus: 'none' | 'recovered' | 'deferred' | 'zero_earned';
    plannedLoanRecoveries: PlannedLoanRecovery[];
    deductions: DailyWageDeductionItem[];
    totalDeductions: number;
    net: number;
    breakdown: DailyWageBreakdown;
    warnings: DailyWageWarningItem[];
    days: DailyWageDayLog[];
    isMonthInProgress: boolean;
}
export interface DailyWageCalcInput {
    employee: {
        id: string;
        employeeCode: string;
        joiningDate?: Date | string | null;
        status?: string | null;
        weeklyOff?: string | null;
        workingSite?: string | null;
        branch?: string | null;
        branchId?: string | null;
        branchRel?: any;
        master?: any;
        lifecycleEvents?: any[];
        shift?: string | null;
        shiftRel?: any;
        salaryStructure?: {
            pfApplicable?: boolean;
            esicApplicable?: boolean;
            ptApplicable?: boolean;
            diwaliBonusApplicable?: boolean;
        } | null;
    };
    periodKey: string;
    attendanceRows: any[];
    holidays?: any[];
    weeklyOffRule?: boolean | ((emp: any, dateStr: string) => boolean);
    approvedLeaves?: any[];
    outdoorDuty?: any[];
    approvedPermissions?: Array<{
        date: Date | string;
        type: string;
        durationMinutes?: number | null;
        status?: string | null;
    }>;
    exitWindow?: {
        isEmployedInMonth: boolean;
        firstPaidDay: number;
        lastPaidDay: number;
        employedDays: number;
        totalDaysInMonth: number;
        joinDate: Date | null;
        exitDate: Date | null;
        isJoinMonth: boolean;
        isExitMonth: boolean;
    };
    ratePerDay: number | null | undefined;
    policy: CompanyWorkerPolicy;
    options?: {
        applyPf?: boolean | null;
        applyEsic?: boolean | null;
        applyPt?: boolean | null;
        applyDiwaliBonus?: boolean | null;
        recoverLoanEmi?: boolean | null;
        lateHandling?: WorkerLateHandlingOverride | null;
    } | null;
    loans?: Array<{
        id: string;
        monthlyEmi: number;
        balanceAmount: number;
        status?: string;
    }>;
    existingLoanRepaymentsByLoanId?: Map<string, {
        id: string;
        amount: number;
        status: string;
    }>;
    statutoryFlags?: {
        pfApplicable?: boolean;
        esicApplicable?: boolean;
        ptApplicable?: boolean;
        diwaliBonusApplicable?: boolean;
    };
    clock?: Date;
}
/**
 * Pure, side-effect-free calculation engine for daily-wage worker pay.
 * Walks each calendar day in the target YYYY-MM month inside the employment window,
 * evaluates precedence: real punch / OD > approved leave > holiday > weekly off > absent,
 * applies company/per-worker late penalty, computes statutory cuts on EARNED pay,
 * and caps loan EMI recovery at disposable earned amount.
 */
export declare function calculateDailyWagePay(input: DailyWageCalcInput): DailyWageCalcResult;
