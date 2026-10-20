export interface BonusScanIssue {
    rowNumber: number;
    name: string;
    code?: string;
    type: 'error' | 'warning' | 'info';
    message: string;
}
export interface MatchedBonusRow {
    rowNumber: number;
    srNo?: number;
    fileEmployeeName: string;
    matchedEmployeeId: string;
    matchedEmployeeName: string;
    matchedEmployeeCode: string;
    department: string;
    designation: string;
    branch: string;
    status: 'new' | 'modified' | 'unchanged';
    oldTotal: number;
    newTotal: number;
    difference: number;
    monthlyBreakdown: {
        month: string;
        oldAmount: number;
        newAmount: number;
        diff: number;
    }[];
    monthlyAmountsMap: Record<string, number>;
    warnings: string[];
}
export interface NotInSystemBonusRow {
    rowNumber: number;
    name: string;
    srNo?: number;
    total: number;
    reason: string;
}
export interface MissingFromBonusEmployee {
    employeeId: string;
    employeeCode: string;
    name: string;
    department: string;
    designation: string;
    branch: string;
    currentAnnualBonus: number;
    currentMonthlyDeduction: number;
}
export interface BulkBonusScanResult {
    token: string;
    year: number;
    cycleName: string;
    fileName: string;
    summary: {
        rowsInFile: number;
        matchedCount: number;
        newCount: number;
        modifiedCount: number;
        unchangedCount: number;
        missingCount: number;
        notInSystemCount: number;
        totalFileBonus: number;
        totalExistingBonus: number;
        bonusDifference: number;
        monthColumns: string[];
    };
    matched: MatchedBonusRow[];
    missingFrom: MissingFromBonusEmployee[];
    notInSystem: NotInSystemBonusRow[];
    issues: BonusScanIssue[];
}
export declare class BulkBonusUploadService {
    /**
     * Helper to normalize string for fuzzy matching
     */
    private static normalizeName;
    /**
     * Format Excel serial date or month name to display string e.g. "Nov 2025"
     */
    private static formatMonthColumn;
    /**
     * Scan and reconcile uploaded Bonus Excel file against Employee & Salary records
     */
    static scan(companyId: string, fileBuffer: Buffer, fileName: string, year?: number, uploadedById?: string): Promise<BulkBonusScanResult>;
    /**
     * Apply scanned bonus changes to database
     * @param mode 'add' (merge and keep other employees) or 'replace' (strictly only count employees in uploaded file)
     */
    static apply(companyId: string, token: string, mode?: 'add' | 'replace', updatedById?: string): Promise<{
        success: boolean;
        appliedCount: number;
        newCount: number;
        modifiedCount: number;
        removedCount: number;
        totalAmount: number;
        year: number;
        mode: 'add' | 'replace';
    }>;
    /**
     * Get active bonus records for Diwali Register
     */
    static getBonusList(companyId: string, year?: number): Promise<{
        id: string;
        employeeId: string;
        employeeName: string;
        employeeCode: string;
        department: string;
        designation: string;
        branch: string;
        avatar: string | null;
        year: number;
        cycleName: string;
        totalBonusAmount: number;
        monthlyDeduction: number;
        monthlyAmounts: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        status: string;
        updatedAt: Date;
    }[]>;
    /**
     * Generate downloadable standard template matching 26 BONUS.xlsx
     */
    static generateTemplate(companyId: string, year?: number): Promise<Buffer>;
}
