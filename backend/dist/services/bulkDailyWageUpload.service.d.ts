export interface WageFileParsedRow {
    sheetName: string;
    rowNumber: number;
    employeeCode: string;
    employeeName: string;
    dailyWageRaw: any;
    dailyWage: number | null;
}
export interface WageScanIssue {
    sheet: string;
    rowNumber: number;
    code: string;
    name: string;
    type: 'error' | 'warning';
    message: string;
}
export interface WageMatchedRow {
    sheet: string;
    rowNumber: number;
    employeeId: string;
    code: string;
    matchedViaLeadingZero: boolean;
    name: string;
    department: string;
    designation: string;
    previousRate: number | null;
    newRate: number;
    delta: number | null;
}
export interface WageScanResult {
    token: string;
    periodKey: string;
    monthLabel: string;
    fileName: string;
    summary: {
        rowsInFile: number;
        matchedCount: number;
        notFoundCount: number;
        notWorkerCount: number;
        duplicateCount: number;
        invalidWageCount: number;
        missingWorkersCount: number;
        errorCount: number;
        warningCount: number;
    };
    matched: WageMatchedRow[];
    notFound: Array<{
        rowNumber: number;
        code: string;
        name: string;
        dailyWage: any;
    }>;
    notWorkers: Array<{
        rowNumber: number;
        code: string;
        name: string;
        designation: string;
        payType: string;
    }>;
    missingWorkers: Array<{
        employeeId: string;
        code: string;
        name: string;
        department: string;
        designation: string;
        currentRate: number | null;
    }>;
    issues: WageScanIssue[];
    expiresAt: string;
}
export declare class BulkDailyWageUploadService {
    static parseWorkbook(fileBuffer: Buffer): {
        rows: WageFileParsedRow[];
        parseIssues: WageScanIssue[];
    };
    /**
     * Generates a blank daily-wage template .xlsx pre-filled with all current daily-wage workers
     * for the selected YYYY-MM month. Daily Wage column is intentionally left blank (never pre-seeded).
     */
    static generateTemplate(companyId: string, periodKey: string): Promise<Buffer>;
    /**
     * Scans an uploaded .xlsx / .csv file and stages a token-backed preview.
     * Rejects negative/zero/>100000 wages, unknown codes, non-worker codes, duplicates, and ambiguous leading zeros.
     */
    static scanFile(companyId: string, periodKey: string, fileBuffer: Buffer, fileName: string, uploadedById?: string): Promise<WageScanResult>;
    /**
     * Atomically applies a scanned daily wage upload by token, writing DailyWageRate +
     * DailyWageAdjustment before/after rows and an AuditLog entry. Blocks double-apply and expired tokens.
     */
    static applyBulkUpload(companyId: string, token: string, actor?: {
        id: string;
        email?: string;
    }): Promise<{
        periodKey: string;
        appliedCount: number;
        skippedPaidCount: number;
        skippedNotWorkerCount: number;
    }>;
}
