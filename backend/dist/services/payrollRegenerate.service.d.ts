export type RegenerationRowStatus = 'Ready to Regenerate' | 'Salary Updated' | 'Attendance Updated' | 'Loan Updated' | 'Full & Final Pending' | 'Paid / Locked' | 'Missing Spine Data' | 'Attendance Mismatch' | 'Not Eligible';
export interface RegenerationPreviewRow {
    employeeId: string;
    employeeCode: string;
    name: string;
    payType: 'monthly' | 'daily_wage';
    employeeStatus: string;
    lastWorkingDate: string | null;
    spineReference: number;
    paidDays: number;
    absentDays: number;
    workingDays: number;
    oldPayslipId: string | null;
    oldStatus: string | null;
    oldGross: number;
    oldDeductions: number;
    oldLoanEmi: number;
    oldSalaryAdvance: number;
    oldNet: number;
    newGross: number;
    newBasic: number;
    newHra: number;
    newAllowances: number;
    newPf: number;
    newEmployerPf: number;
    newEsic: number;
    newEmployerEsic: number;
    newPt: number;
    newTds: number;
    newOtherDeductions: number;
    newLoanEmi: number;
    newSalaryAdvance: number;
    newLopDeduction: number;
    newDeductions: number;
    newNet: number;
    newStatus: string;
    netDifference: number;
    grossDifference: number;
    status: RegenerationRowStatus;
    willUpdate: boolean;
    reason: string;
    remarks: string;
    plannedLoans: Array<{
        loanId: string;
        emi: number;
    }>;
    structureSnapshot: Record<string, any>;
}
export interface RegenerationPreviewResult {
    companyId: string;
    periodKey: string;
    month: string;
    year: number;
    generatedAt: string;
    summary: {
        totalEmployeesEvaluated: number;
        eligibleCount: number;
        willRegenerateCount: number;
        newlyIncludedResignedCount: number;
        excludedCount: number;
        paidLockedSkippedCount: number;
        loanUpdatesCount: number;
        attendanceUpdatesCount: number;
        salaryUpdatesCount: number;
        missingSpineCount: number;
        oldTotals: {
            gross: number;
            deductions: number;
            net: number;
        };
        newTotals: {
            gross: number;
            deductions: number;
            net: number;
        };
    };
    rows: RegenerationPreviewRow[];
}
export declare class PayrollRegenerateService {
    /**
     * Dry-run preview of regenerating payslips for a given month/year using latest
     * approved Spine overrides, SalaryStructure, Attendance, Loans, and F&F rules.
     * Performs ZERO database writes.
     */
    static previewRegeneration(companyId: string, monthInput: string | number, yearInput: number): Promise<RegenerationPreviewResult>;
    /**
     * Executes confirmed payslip regeneration inside a database transaction with
     * concurrency protection, paid-payslip immutability, idempotent loan reconciliation,
     * and AuditLog recording.
     */
    static applyRegeneration(companyId: string, monthInput: string | number, yearInput: number, actorUserId: string, confirm: boolean): Promise<{
        preview: RegenerationPreviewResult;
        applied: {
            updatedCount: number;
            createdCount: number;
            loansReconciled: number;
        };
    }>;
}
