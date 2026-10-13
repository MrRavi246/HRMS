export interface AuditLogOptions {
    module?: string;
    event?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
    paginated?: boolean;
}
export declare class AuditService {
    /**
     * Safely create an enterprise audit log entry
     */
    static log(params: {
        companyId: string;
        userId?: string | null;
        event: string;
        payload?: any;
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        id: string;
        companyId: string;
        createdAt: Date;
        userId: string | null;
        event: string;
        ipAddress: string | null;
        userAgent: string | null;
        payload: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
    } | null>;
    /**
     * Fetch audit logs with rich filters, search, and optional pagination
     */
    static getAuditLogs(companyId: string, options?: AuditLogOptions): Promise<{
        id: string;
        event: string;
        user_name: string;
        user_email: string;
        user_avatar: string | null;
        user_role: string;
        ip_address: string;
        user_agent: string | null;
        payload: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        created_at: string;
    }[] | {
        logs: {
            id: string;
            event: string;
            user_name: string;
            user_email: string;
            user_avatar: string | null;
            user_role: string;
            ip_address: string;
            user_agent: string | null;
            payload: import("../../prisma/generated/client/runtime/library.js").JsonValue;
            created_at: string;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    /**
     * Aggregated statistics for the audit dashboard telemetry
     */
    static getAuditStats(companyId: string): Promise<{
        totalLogs: number;
        todayLogs: number;
        attendanceModifications: number;
        leaveActions: number;
        payrollActions: number;
        securityEvents: number;
    }>;
}
