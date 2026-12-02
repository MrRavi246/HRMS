export declare function normalizeEmployeeCode(raw: unknown): string;
export interface ParsedSpineRow {
    sourceType: 'staff_spine' | 'worker_spine';
    sourceSheet: string;
    sourceCode: string;
    employeeName: string;
    branch?: string;
    department?: string;
    designation?: string;
    payType: 'monthly' | 'daily_wage';
    workingDays: number;
    paidDays: number;
    absentDays: number;
    presentDays: number;
    paidLeaveDays: number;
    unpaidLeaveDays: number;
    weeklyOffDays: number;
    holidayDays: number;
    monthlyCtc: number | null;
    dailyWageRate: number | null;
    grossBasic: number;
    grossHra: number;
    grossOtherAllowance: number;
    basicSalary: number;
    hra: number;
    otherAllowance: number;
    advanceBonus: number;
    grossSalary: number;
    pf: number;
    employerPf: number;
    esic: number;
    employerEsic: number;
    pt: number;
    tds: number;
    loanEmi: number;
    salaryAdvance: number;
    gratuity: number;
    otherDeductions: number;
    totalDeductions: number;
    netSalary: number;
    isFnf: boolean;
    rawRow: Record<string, unknown>;
}
export interface ReconciliationPreviewRow {
    sourceType: 'staff_spine' | 'worker_spine';
    sourceSheet: string;
    sourceCode: string;
    employeeName: string;
    payType: 'monthly' | 'daily_wage';
    mappingStatus: 'matched' | 'alias_mapped' | 'missing_employee' | 'duplicate_mapping';
    employeeId: string | null;
    employeeCode: string | null;
    dbEmployeeName: string | null;
    dbPayType: string | null;
    spinePaidDays: number;
    hrmsPaidDays: number | null;
    spineRate: number;
    hrmsRate: number | null;
    spineGross: number;
    hrmsGross: number | null;
    spineDeductions: number;
    hrmsDeductions: number | null;
    spineNetPay: number;
    hrmsNetPay: number | null;
    netDiff: number;
    mismatches: string[];
    parsedRecord: ParsedSpineRow;
}
export declare class PayrollReconciliationService {
    static parseStaffSpineBuffer(buffer: Buffer): {
        periodKey: string | null;
        rows: ParsedSpineRow[];
    };
    static parseWorkerSpineBuffer(buffer: Buffer): {
        periodKey: string | null;
        rows: ParsedSpineRow[];
    };
    static previewReconciliation(companyId: string, params: {
        periodKey?: string;
        staffBuffer?: Buffer;
        workerBuffer?: Buffer;
    }): Promise<{
        periodKey: string;
        summary: {
            totalRecords: number;
            totalStaff: number;
            totalWorkers: number;
            matchedCount: number;
            missingEmployees: number;
            duplicateMappings: number;
            paidDaysMismatches: number;
            rateMismatches: number;
            deductionMismatches: number;
            netPayMismatches: number;
            totalSpineNetPay: number;
            totalHrmsNetPay: number;
            totalDifference: number;
        };
        rows: ReconciliationPreviewRow[];
    }>;
    static applyReconciliation(companyId: string, actorUserId: string, params: {
        periodKey: string;
        rows: ReconciliationPreviewRow[];
        sourceFilename?: string;
    }): Promise<{
        periodKey: string;
        appliedOverrides: number;
        updatedPayslips: number;
        skippedPaidPayslips: number;
        missingEmployees: ReconciliationPreviewRow[];
        duplicateMappings: ReconciliationPreviewRow[];
    }>;
}
