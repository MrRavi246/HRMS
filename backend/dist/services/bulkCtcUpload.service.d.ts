export type CtcUploadMode = 'next_month' | 'current_month' | 'all_time';
export interface FileParsedRow {
    sheetName: string;
    rowNumber: number;
    rawCode: string;
    employeeCode: string;
    employeeName: string;
    branch: string;
    department: string;
    designation: string;
    employeeType: string;
    ctc: number;
    basic: number;
    hra: number;
    otherAllowance: number;
    pfEmployee: number;
    pfEmployer: number;
    pt: number;
    tds: number;
    bonus: number;
    perDay?: number;
}
export interface RowIssue {
    sheet: string;
    rowNumber: number;
    code: string;
    name: string;
    type: 'error' | 'warning';
    message: string;
}
export interface MatchedRow {
    sheet: string;
    rowNumber: number;
    code: string;
    employeeId: string;
    employeeName: string;
    dbName: string;
    branch: string;
    department: string;
    designation: string;
    employeeType: string;
    oldCtc: number;
    newCtc: number;
    difference: number;
    oldBasic: number;
    newBasic: number;
    hra: number;
    otherAllowance: number;
    pfEmployee: number;
    pfEmployer: number;
    pt: number;
    tds: number;
    bonus: number;
    warnings: string[];
}
export interface MissingEmployee {
    code: string;
    name: string;
    branch: string;
    department: string;
    designation: string;
    status: string;
    isActive: boolean;
    currentCtc: number;
}
export interface NotInSystemRow {
    sheet: string;
    rowNumber: number;
    code: string;
    name: string;
    ctc: number;
    department: string;
    designation: string;
}
export interface BulkCtcScanResult {
    token: string;
    mode: CtcUploadMode;
    fileName: string;
    summary: {
        rowsInFile: number;
        matchedCount: number;
        missingFromCount: number;
        notInSystemCount: number;
        skippedWorkersCount?: number;
        errorCount: number;
        warningCount: number;
    };
    matched: MatchedRow[];
    missingFrom: MissingEmployee[];
    notInSystem: NotInSystemRow[];
    skippedWorkers?: Array<{
        code: string;
        name: string;
        designation: string;
        reason: string;
    }>;
    issues: RowIssue[];
    expiresAt: string;
}
export declare class BulkCtcUploadService {
    /**
     * Helper to normalize a string for header matching
     */
    static normalizeHeader(val: any): string;
    /**
     * Finds the header row index (0-based) within the first 10 rows of a sheet.
     */
    static detectHeaderRowIndex(rawRows: any[][]): {
        headerIndex: number;
        columnMap: Record<string, number>;
    };
    /**
     * Parses raw value to number safely
     */
    static parseNumber(val: any): number;
    /**
     * Parses all sheets in workbook buffer and extracts structured rows
     */
    static parseWorkbook(buffer: Buffer): {
        rows: FileParsedRow[];
        parseIssues: RowIssue[];
    };
    /**
     * Scans and reconciles uploaded buffer against all company employees
     */
    static scanFile(companyId: string, fileBuffer: Buffer, fileName: string, mode: CtcUploadMode, uploadedById?: string): Promise<BulkCtcScanResult>;
    /**
     * Applies validated CTC records atomically
     */
    static applyBulkUpload(companyId: string, token: string, modeOverride?: CtcUploadMode, appliedById?: string): Promise<{
        appliedCount: number;
        message: string;
        mode: string;
    }>;
    /**
     * Generates a clean Excel template with data sheet & instructions sheet
     */
    static generateTemplate(companyId: string): Promise<Buffer>;
}
