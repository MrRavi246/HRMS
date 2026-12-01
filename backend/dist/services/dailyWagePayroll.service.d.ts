import { DailyWageCalcResult, WorkerLateHandlingOverride } from '../utils/workerPolicy.js';
export interface DailyWageWorkerPreviewRow {
    employeeId: string;
    employeeCode: string;
    name: string;
    department: string;
    designation: string;
    branch: string;
    workingSite: string;
    weeklyOffDay: string;
    periodKey: string;
    ratePerDay: number | null;
    lastKnownRate: number | null;
    lastKnownRatePeriod: string | null;
    wageMissing: boolean;
    canGenerate: boolean;
    payslipId: string | null;
    payslipStatus: string | null;
    isPaidLocked: boolean;
    options: {
        applyPf: boolean;
        applyEsic: boolean;
        applyPt: boolean;
        applyPfOverride: boolean | null;
        applyEsicOverride: boolean | null;
        applyPtOverride: boolean | null;
        recoverLoanEmi: boolean;
        lateHandling: WorkerLateHandlingOverride;
        notes: string | null;
    };
    hasActiveLoan: boolean;
    activeLoanBalance: number;
    activeLoanMonthlyEmi: number;
    calculation: DailyWageCalcResult;
}
export declare class DailyWagePayrollService {
    /**
     * Dry run (default) or apply pay-type sync for existing employees whose Employee.designation
     * currently matches WORKER_JOB_ROLES. Refuses applying into months that already contain paid payslips
     * unless effectiveMonth is strictly later than those paid payslip months.
     */
    static syncWorkersPayType(companyId: string, params: {
        apply?: boolean;
        effectiveMonth?: string;
        confirm?: boolean;
    }, actor?: {
        id: string;
        email?: string;
    }): Promise<{
        dryRun: boolean;
        effectiveMonth: string;
        suggestedEffectiveMonth: string;
        matchedRolePatterns: string[];
        candidateCount: number;
        hasPaidConflict: boolean;
        candidates: {
            employeeId: string;
            employeeCode: string;
            name: string;
            designation: string;
            department: string;
            currentPayType: string;
            payTypeSource: string;
            lastPayslipMonth: string | null;
            lastPayslipPeriodKey: string | null;
            lastPayslipStatus: string | null;
            paidBlockingEffectiveMonth: boolean;
        }[];
        switchedCount?: undefined;
    } | {
        dryRun: boolean;
        effectiveMonth: string;
        switchedCount: number;
        candidates: {
            employeeId: string;
            employeeCode: string;
            name: string;
            designation: string;
            department: string;
            currentPayType: string;
            payTypeSource: string;
            lastPayslipMonth: string | null;
            lastPayslipPeriodKey: string | null;
            lastPayslipStatus: string | null;
            paidBlockingEffectiveMonth: boolean;
        }[];
        suggestedEffectiveMonth?: undefined;
        matchedRolePatterns?: undefined;
        candidateCount?: undefined;
        hasPaidConflict?: undefined;
    }>;
    /**
     * Live preview of all daily-wage workers for a YYYY-MM month using read-only attendance queries
     * and the single pure calculateDailyWagePay function. Never creates attendance or salary rows.
     */
    static getDailyWagePreview(companyId: string, periodInput?: string, filters?: {
        department?: string;
        search?: string;
        missingWageOnly?: boolean;
        clock?: Date;
    }): Promise<{
        periodKey: string;
        monthLabel: string;
        isMonthInProgress: boolean;
        policy: import("../utils/workerPolicy.js").CompanyWorkerPolicy;
        summary: {
            workerCount: number;
            missingWageCount: number;
            blockedCount: number;
            totalPaidDays: number;
            totalEarned: number;
            totalPf: number;
            totalEsic: number;
            totalPt: number;
            totalLoanEmi: number;
            totalDeductions: number;
            totalNet: number;
            totalLateMarks: number;
            totalLatePenaltyDays: number;
            totalMissedPunchOuts: number;
        };
        workers: DailyWageWorkerPreviewRow[];
        schemaNotPatched: boolean;
    } | {
        periodKey: string;
        monthLabel: string;
        isMonthInProgress: boolean;
        policy: import("../utils/workerPolicy.js").CompanyWorkerPolicy;
        summary: {
            workerCount: number;
            missingWageCount: number;
            blockedCount: number;
            totalPaidDays: number;
            totalEarned: number;
            totalPf: number;
            totalEsic: number;
            totalPt: number;
            totalLoanEmi: number;
            totalDeductions: number;
            totalNet: number;
            totalLateMarks: number;
            totalLatePenaltyDays: number;
            totalMissedPunchOuts: number;
        };
        workers: DailyWageWorkerPreviewRow[];
        schemaNotPatched?: undefined;
    }>;
    /**
     * Upserts a single worker's daily wage for YYYY-MM with strict range checks (>0, <=100000),
     * paid-payslip immutability check, DailyWageAdjustment history, and AuditLog.
     */
    static setWorkerWageRate(companyId: string, employeeId: string, payload: {
        periodKey: string;
        ratePerDay: number;
        reason?: string;
    }, actor?: {
        id: string;
        email?: string;
    }): Promise<{
        createdAt: Date;
        id: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        periodKey: string;
        ratePerDay: number;
        setById: string | null;
    }>;
    /**
     * Bulk sets one daily wage rate across selected daily-wage workers for YYYY-MM.
     */
    static bulkSetWorkerWageRate(companyId: string, payload: {
        periodKey: string;
        employeeIds: string[];
        ratePerDay: number;
        reason?: string;
    }, actor?: {
        id: string;
        email?: string;
    }): Promise<{
        periodKey: string;
        ratePerDay: number;
        updatedCount: number;
        skippedPaidCount: number;
    }>;
    /**
     * Copies daily wages from the previous calendar month when explicitly requested by HR.
     * Does not seed or infer anything automatically.
     */
    static copyPreviousMonthWages(companyId: string, payload: {
        periodKey: string;
        employeeIds?: string[];
        overwriteExisting?: boolean;
    }, actor?: {
        id: string;
        email?: string;
    }): Promise<{
        periodKey: string;
        sourcePeriodKey: string;
        copiedCount: number;
        skippedMissingPrevious: number;
        skippedExisting: number;
        skippedPaid: number;
    }>;
    /**
     * Updates per-worker per-month WorkerPayrollOptions (PF/ESIC/PT/Loan EMI/Late Handling) and AuditLogs changes.
     */
    static updateWorkerOptions(companyId: string, employeeId: string, periodInput: string, patch: {
        applyPf?: boolean | null;
        applyEsic?: boolean | null;
        applyPt?: boolean | null;
        recoverLoanEmi?: boolean;
        lateHandling?: WorkerLateHandlingOverride | null;
        notes?: string | null;
    }, actor?: {
        id: string;
        email?: string;
    }): Promise<{
        createdAt: Date;
        id: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        notes: string | null;
        periodKey: string;
        updatedById: string | null;
        applyPf: boolean | null;
        applyEsic: boolean | null;
        applyPt: boolean | null;
        recoverLoanEmi: boolean;
        lateHandling: string | null;
    }>;
    /**
     * Transactional daily-wage payslip generator invoked inside PayrollService.generateMonthlyPayroll
     * (or directly for daily-wage batches). Enforces missing-wage blocking, in-progress confirmation,
     * paid-payslip immutability, additive Payslip compatibility fields, and idempotent LoanRepayment reconciliation.
     */
    static generateDailyWagePayslipsTx(params: {
        tx: any;
        companyId: string;
        workerRows: DailyWageWorkerPreviewRow[];
        periodKey: string;
        formattedMonth: string;
        year: number;
        disburseNow?: boolean;
        confirmInProgress?: boolean;
        employeeIds?: string[];
    }): Promise<{
        payslips: any[];
        loanDeductionsProcessed: any[];
        skippedPaidCount: number;
    }>;
}
