export type LeaveUploadMode = 'set_balance' | 'adjust';
export interface StagedLeaveRow {
    rowNumber: number;
    employeeId: string;
    employeeCode: string;
    employeeName: string;
    department: string;
    leaveBalanceId: string;
    beforeAllocated: number;
    beforeUsed: number;
    beforePending: number;
    beforeRemaining: number;
    afterAllocated: number;
    afterUsed: number;
    afterPending: number;
    afterRemaining: number;
    delta: number;
    reason: string;
    warnings: string[];
}
export interface UnmatchedRow {
    rowNumber: number;
    rawCode: string;
    rawName: string;
    used?: number;
    balance?: number;
    reason: string;
}
export interface BulkLeaveScanResult {
    token: string;
    fileName: string;
    mode: LeaveUploadMode;
    totalRows: number;
    matchedCount: number;
    unmatchedCount: number;
    warningCount: number;
    expiresAt: string;
    matched: StagedLeaveRow[];
    unmatched: UnmatchedRow[];
}
export declare class BulkLeaveUploadService {
    /**
     * Helper to normalize headers
     */
    private static normalizeHeader;
    /**
     * Parses number cleanly
     */
    private static parseNumber;
    /**
     * Generates downloadable Excel template with active employees pre-filled.
     */
    static generateTemplate(companyId: string): Promise<Buffer>;
    /**
     * Scans and parses uploaded .xlsx / .xls / .csv buffer.
     * Matches both standard template and client custom layouts (e.g. 'Full Name - Code', 'Used Leaves', 'Balance Leaves').
     */
    static scanFile(options: {
        companyId: string;
        fileBuffer: Buffer;
        fileName: string;
        mode?: LeaveUploadMode;
        uploadedById: string;
        defaultReason?: string;
    }): Promise<BulkLeaveScanResult>;
    /**
     * Applies staged bulk upload token atomically with LeaveAdjustment records and AuditLog.
     */
    static applyUpload(options: {
        companyId: string;
        token: string;
        appliedById: string;
    }): Promise<{
        appliedCount: number;
    }>;
    /**
     * Single employee manual balance adjustment.
     */
    static adjustSingleEmployee(options: {
        companyId: string;
        employeeId: string;
        mode: 'set_balance' | 'adjust';
        newAllocated?: number;
        newUsed?: number;
        newRemaining?: number;
        delta?: number;
        reason: string;
        createdById: string;
    }): Promise<{
        type: string;
        id: string;
        companyId: string;
        createdAt: Date;
        employeeId: string;
        reason: string;
        createdById: string;
        mode: string;
        asOfDate: Date;
        delta: number;
        beforeAllocated: number;
        beforeUsed: number;
        beforePending: number;
        beforeRemaining: number;
        afterAllocated: number;
        afterUsed: number;
        afterPending: number;
        afterRemaining: number;
        leaveBalanceId: string;
        bulkUploadId: string | null;
    }>;
    /**
     * Get history of leave adjustments for audit and transparency.
     */
    static getAdjustments(companyId: string, options?: {
        employeeId?: string;
        type?: string;
        limit?: number;
    }): Promise<{
        id: string;
        employeeId: string;
        employeeCode: string;
        employeeName: string;
        department: string;
        type: string;
        mode: string;
        beforeAllocated: number;
        beforeUsed: number;
        beforePending: number;
        beforeRemaining: number;
        afterAllocated: number;
        afterUsed: number;
        afterPending: number;
        afterRemaining: number;
        delta: number;
        reason: string;
        asOfDate: string;
        createdAt: string;
        createdById: string;
    }[]>;
}
