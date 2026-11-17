export type AuditCategory = 'all' | 'auth' | 'security' | 'employee' | 'attendance' | 'bulk_attendance' | 'leave' | 'payroll' | 'expense' | 'asset' | 'admin' | 'administration' | 'reports' | 'recruitment' | 'system' | (string & {});
export type AuditAction = 'create' | 'update' | 'delete' | 'approve' | 'reject' | 'login' | 'logout' | 'scan' | 'apply' | 'export' | 'download' | 'override' | 'settle' | 'assign' | 'return' | 'cancel' | 'toggle' | 'status_change' | 'permission_change' | 'settings_update' | 'import' | 'disburse' | 'generate' | 'bulk_upload' | 'action' | (string & {});
export type AuditResult = 'success' | 'failed' | 'denied' | 'partial' | string;
export interface AuditDiffItem {
    field: string;
    label?: string;
    previousValue: any;
    newValue: any;
    type?: 'changed' | 'added' | 'removed';
}
export interface RecordAuditParams {
    companyId: string;
    userId?: string | null;
    actorId?: string | null;
    actor?: {
        id?: string;
        email?: string;
        role?: any;
        name?: string;
    } | null;
    actorRole?: string | null;
    category: AuditCategory;
    action: AuditAction;
    event: string;
    targetType?: string | null;
    targetId?: string | null;
    targetName?: string | null;
    summary: string;
    result?: AuditResult;
    source?: string;
    ipAddress?: string | null;
    userAgent?: string | null;
    previousState?: any;
    newState?: any;
    diff?: AuditDiffItem[];
    metadata?: Record<string, any>;
    payload?: any;
    reason?: string | null;
    tx?: any;
}
export interface AuditLogOptions {
    category?: string;
    action?: string;
    actorId?: string;
    targetType?: string;
    targetId?: string;
    result?: string;
    source?: string;
    module?: string;
    event?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
    sortBy?: 'createdAt' | 'category' | 'action' | 'result';
    sortOrder?: 'asc' | 'desc';
    paginated?: boolean;
}
export declare class AuditService {
    /**
     * Automatically calculates clean field-level diff between two object states
     */
    static calculateDiff(previousState?: any, newState?: any, options?: {
        maskSensitive?: boolean;
    }): AuditDiffItem[];
    /**
     * Safely records an enterprise audit log entry with optional atomic transaction support
     */
    static record(params: RecordAuditParams): Promise<any>;
    /**
     * Backward-compatible alias for existing log calls
     */
    static log(params: {
        companyId: string;
        userId?: string | null;
        event: string;
        payload?: any;
        ipAddress?: string;
        userAgent?: string;
        category?: AuditCategory;
        action?: AuditAction;
        summary?: string;
    }): Promise<any>;
    /**
     * Retrieves searchable, filterable audit logs with server-side pagination and RBAC masking
     */
    static getAuditLogs(companyId: string, options?: AuditLogOptions, viewerUser?: {
        id?: string;
        role?: any;
    }): Promise<{
        id: string;
        event: string;
        category: string;
        action: string;
        summary: any;
        target_type: any;
        target_id: any;
        target_name: any;
        result: any;
        source: string;
        actor_id: string | null;
        actor_name: any;
        actor_email: string | null;
        actor_avatar: string | null;
        actor_role: any;
        actorName: any;
        actorRole: any;
        details: any;
        ip_address: string;
        user_agent: string | null;
        diff: any;
        metadata: any;
        reason: any;
        created_at: string;
    }[] | {
        logs: {
            id: string;
            event: string;
            category: string;
            action: string;
            summary: any;
            target_type: any;
            target_id: any;
            target_name: any;
            result: any;
            source: string;
            actor_id: string | null;
            actor_name: any;
            actor_email: string | null;
            actor_avatar: string | null;
            actor_role: any;
            actorName: any;
            actorRole: any;
            details: any;
            ip_address: string;
            user_agent: string | null;
            diff: any;
            metadata: any;
            reason: any;
            created_at: string;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    /**
     * Retrieves single audit log item with full diff and authorized field inspection
     */
    static getAuditLogById(companyId: string, id: string, viewerUser?: {
        id?: string;
        role?: any;
    }): Promise<{
        id: string;
        event: string;
        category: string;
        action: string;
        summary: any;
        target_type: any;
        target_id: any;
        target_name: any;
        result: string;
        source: string;
        actor_id: string | null;
        actor_name: string;
        actor_email: string | null;
        actor_avatar: string | null;
        actor_role: string;
        ip_address: string;
        user_agent: string | null;
        diff: any;
        metadata: any;
        reason: any;
        created_at: string;
    } | null>;
    /**
     * Generates safe server-side Excel or CSV export for filtered audit logs
     */
    static exportAuditLogs(companyId: string, options?: AuditLogOptions, viewerUser?: {
        id?: string;
        email?: string;
        role?: any;
    }, format?: 'xlsx' | 'csv', meta?: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        buffer: Buffer;
        fileName: string;
        mimeType: string;
        count: number;
    }>;
    /**
     * Aggregated statistics for the audit dashboard telemetry
     */
    static getAuditStats(companyId: string): Promise<{
        totalLogs: number;
        todayLogs: number;
        securityEvents: number;
        failedEvents: number;
        attendanceModifications: number;
        employeeActions: number;
        leaveActions: number;
        payrollActions: number;
    }>;
    /**
     * Helper to infer category for legacy audit events
     */
    private static inferCategory;
    /**
     * Helper to infer action for legacy audit events
     */
    private static inferAction;
}
