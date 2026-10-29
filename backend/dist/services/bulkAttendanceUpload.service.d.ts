export type AttendanceConflictPolicy = 'protect_manual' | 'review_manual';
export interface FileParsedAttendanceRow {
    sheetName: string;
    rowNumber: number;
    rawCode: string;
    employeeCode: string;
    rawDate: any;
    dateStr: string;
    rawStatus: string;
    normalizedStatus: string;
    employeeName?: string;
    punchIn?: string | null;
    punchOut?: string | null;
    lunchMinutes?: number | null;
    remarks?: string | null;
    parseError?: string;
}
export interface AttendanceRowIssue {
    sheet: string;
    rowNumber: number;
    code: string;
    date: string;
    name?: string;
    severity: 'error' | 'warning';
    message: string;
}
export type AttendanceChangeClassification = 'new_record' | 'eligible_update' | 'manual_conflict' | 'unchanged' | 'employee_not_found' | 'error_blocked';
export interface AttendanceScanRow {
    id: string;
    sheet: string;
    rowNumber: number;
    code: string;
    date: string;
    nameInFile?: string;
    dbName?: string;
    department?: string;
    designation?: string;
    branch?: string;
    employeeId?: string;
    existingStatus?: string | null;
    uploadedStatus: string;
    proposedStatus: string;
    existingPunchIn?: string | null;
    existingPunchOut?: string | null;
    uploadedPunchIn?: string | null;
    uploadedPunchOut?: string | null;
    proposedPunchIn?: string | null;
    proposedPunchOut?: string | null;
    existingWorkingHours?: string | null;
    proposedWorkingHours?: string | null;
    classification: AttendanceChangeClassification;
    isManuallyProtected: boolean;
    manualRemarks?: string | null;
    manualModifiedAt?: string | null;
    manualModifiedByName?: string | null;
    decision: 'keep_manual' | 'apply_uploaded';
    reason: string;
    existingRecordId?: string | null;
    snapshotUpdatedAt?: string | null;
    warnings: string[];
}
export interface BulkAttendanceScanResult {
    token: string;
    policy: AttendanceConflictPolicy;
    fileName: string;
    summary: {
        rowsInFile: number;
        validCount: number;
        readyToApplyCount: number;
        newCount: number;
        updateCount: number;
        conflictCount: number;
        unchangedCount: number;
        notInSystemCount: number;
        errorCount: number;
        warningCount: number;
    };
    rows: AttendanceScanRow[];
    readyToApply: AttendanceScanRow[];
    manualConflicts: AttendanceScanRow[];
    newRecords: AttendanceScanRow[];
    unchangedRecords: AttendanceScanRow[];
    notInSystem: AttendanceScanRow[];
    issues: AttendanceRowIssue[];
    expiresAt: string;
}
export interface BulkAttendanceApplyResult {
    appliedCount: number;
    newCount: number;
    updateCount: number;
    manualPreservedCount: number;
    manualOverriddenCount: number;
    unchangedCount: number;
    skippedCount: number;
    message: string;
    token: string;
    reportRows: any[];
}
export declare function isRecordManuallyProtected(record: any): boolean;
export declare class BulkAttendanceUploadService {
    /**
     * Normalize a header string for tolerant comparison
     */
    static normalizeHeader(val: any): string;
    /**
     * Automatically locate header row index in the first 10 rows
     */
    static detectHeaderRowIndex(rawRows: any[][]): {
        headerIndex: number;
        columnMap: Record<string, number>;
    };
    /**
     * Parse various date representations into YYYY-MM-DD
     */
    static parseDateString(raw: any): {
        dateStr: string;
        error?: string;
    };
    /**
     * Parse status string to canonical status
     */
    static parseStatus(raw: any): {
        status: string;
        error?: string;
    };
    /**
     * Parse time string to clean HH:MM format
     */
    static parseTime(raw: any): string | null;
    /**
     * Calculate duration string between two times
     */
    static calculateDuration(inTime?: string | null, outTime?: string | null, status?: string): string;
    /**
     * Today in IST Date object
     */
    static getISTDate(date?: Date): Date;
    /**
     * Endpoint 1: Scan and reconcile uploaded spreadsheet
     */
    static scanFile(companyId: string, buffer: Buffer, fileName: string, policy?: AttendanceConflictPolicy, actorUserId?: string): Promise<BulkAttendanceScanResult>;
    /**
     * Endpoint 2: Confirm & Apply scanned attendance batch
     */
    static applyBulkUpload(companyId: string, token: string, decisions?: Record<string, 'keep_manual' | 'apply_uploaded'>, actorUserId?: string, userRemarks?: string): Promise<BulkAttendanceApplyResult>;
    /**
     * Endpoint 3: Generate standard downloadable Excel template
     */
    static generateTemplate(companyId: string): Promise<Buffer>;
    /**
     * Endpoint 4: Generate Excel or CSV completion audit report
     */
    static generateReport(companyId: string, token: string, format?: 'xlsx' | 'csv'): Promise<Buffer>;
}
