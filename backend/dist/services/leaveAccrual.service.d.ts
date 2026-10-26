export interface AccrualResult {
    companyId: string;
    companyName: string;
    periodKey: string;
    totalEligible: number;
    creditedCount: number;
    skippedAlreadyCredited: number;
    skippedProbation: number;
    skippedInactive: number;
    errors: Array<{
        employeeId: string;
        employeeCode: string;
        error: string;
    }>;
    details: Array<{
        employeeId: string;
        employeeCode: string;
        name: string;
        action: 'credited' | 'already_credited' | 'probation_skipped' | 'error';
        beforeAllocated?: number;
        afterAllocated?: number;
        beforeRemaining?: number;
        afterRemaining?: number;
        message?: string;
    }>;
}
/**
 * Returns the current date in Asia/Kolkata (IST).
 */
export declare function getNowIST(): Date;
/**
 * Formats a Date into 'YYYY-MM' periodKey using IST.
 */
export declare function getPeriodKeyIST(d?: Date): string;
export declare class LeaveAccrualService {
    /**
     * Run monthly accrual for a company or all active companies.
     * By default uses IST current year-month.
     * Idempotent: checks LeaveAccrualLog for each employee and periodKey.
     */
    static runMonthlyAccrual(options?: {
        companyId?: string;
        periodKey?: string;
        isDryRun?: boolean;
        source?: 'monthly_job' | 'catch_up' | 'manual';
    }): Promise<AccrualResult[]>;
    /**
     * Carry forward remaining balance to the next year on Jan 1st.
     */
    static carryForwardYearEnd(options: {
        fromYear: number;
        toYear: number;
        companyId?: string;
        isDryRun?: boolean;
        createdById: string;
    }): Promise<{
        employeeId: string;
        employeeCode: string;
        carryOver: number;
        action: string;
    }[]>;
}
