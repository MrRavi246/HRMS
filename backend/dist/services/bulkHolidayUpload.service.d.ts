export interface ScannedHolidayItem {
    sheetName: string;
    rowNumber: number;
    srNo?: number;
    name: string;
    date: string;
    dayOfWeek: string;
    daysCount?: number;
    type: string;
    remarks?: string;
    branchId: string | null;
    branchName: string;
    status: 'new' | 'modified' | 'unchanged';
    existingHoliday?: {
        id: string;
        name: string;
        date: string;
        type: string;
        branchName?: string;
    };
}
export interface BranchHolidaySummary {
    branchId: string | null;
    branchName: string;
    sheetName: string;
    totalHolidays: number;
    newCount: number;
    modifiedCount: number;
    unchangedCount: number;
}
export interface BulkHolidayScanResult {
    token: string;
    fileName: string;
    year: number;
    summary: {
        totalHolidaysInFile: number;
        newCount: number;
        modifiedCount: number;
        unchangedCount: number;
        branchesCount: number;
        sheetsDetected: string[];
    };
    branchSummaries: BranchHolidaySummary[];
    holidays: ScannedHolidayItem[];
    issues: {
        sheet: string;
        rowNumber: number;
        message: string;
        type: 'warning' | 'error';
    }[];
}
export declare class BulkHolidayUploadService {
    /**
     * Parse Excel date cell reliably using SSF date codes or formatted text
     */
    private static parseCellDate;
    /**
     * Detect Holiday Name even when accidentally entered as an Excel date code
     */
    private static cleanHolidayName;
    /**
     * Match sheet name to company branches
     */
    private static resolveBranchForSheet;
    /**
     * Scan uploaded holiday spreadsheet and compute changes diff against DB
     */
    static scan(companyId: string, fileBuffer: Buffer, fileName: string, fallbackBranchId?: string): Promise<BulkHolidayScanResult>;
    /**
     * Commit scanned holidays to MySQL database
     */
    static apply(companyId: string, token: string, mode?: 'merge' | 'replace'): Promise<{
        success: boolean;
        createdCount: number;
        updatedCount: number;
        totalHolidays: number;
        branchesImpacted: number;
    }>;
    /**
     * Generate downloadable standard multi-sheet template matching holidays data (1).xlsx
     */
    static generateTemplate(companyId: string): Promise<Buffer>;
}
