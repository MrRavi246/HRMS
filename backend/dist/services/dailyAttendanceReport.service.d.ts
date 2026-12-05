export interface UpdateReportScheduleInput {
    enabled?: boolean;
    sendTime?: string;
    toEmails?: string[];
    ccEmails?: string[];
    mode?: string;
    sendOnHolidays?: boolean;
}
export interface RunDailyAttendanceReportOptions {
    companyId: string;
    reportDate?: string;
    triggeredBy: 'cron_http' | 'timer' | 'manual' | 'test' | 'retry';
    force?: boolean;
    actorId?: string;
}
export interface TestDailyAttendanceReportOptions {
    companyId: string;
    recipientEmail: string;
    actorId?: string;
}
export declare class DailyAttendanceReportService {
    /**
     * Retrieves the report schedule for a company, auto-creating a disabled default if none exists.
     */
    static getSchedule(companyId: string): Promise<{
        id: string;
        createdAt: Date;
        companyId: string;
        updatedAt: Date;
        updatedById: string | null;
        timezone: string;
        enabled: boolean;
        mode: string;
        reportType: string;
        sendTime: string;
        toEmails: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        ccEmails: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        sendOnHolidays: boolean;
    }>;
    /**
     * Updates schedule settings for daily attendance report
     */
    static updateSchedule(companyId: string, input: UpdateReportScheduleInput, actorId?: string): Promise<{
        id: string;
        createdAt: Date;
        companyId: string;
        updatedAt: Date;
        updatedById: string | null;
        timezone: string;
        enabled: boolean;
        mode: string;
        reportType: string;
        sendTime: string;
        toEmails: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        ccEmails: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        sendOnHolidays: boolean;
    }>;
    /**
     * Retrieves execution history logs
     */
    static getHistory(companyId: string, limit?: number): Promise<{
        status: string;
        error: string | null;
        id: string;
        createdAt: Date;
        companyId: string;
        updatedAt: Date;
        startedAt: Date;
        messageId: string | null;
        reportType: string;
        reportDate: Date;
        scheduledFor: Date;
        attempts: number;
        recipients: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        attachmentName: string | null;
        summaryJson: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        sentAt: Date | null;
        triggeredBy: string;
    }[]>;
    /**
     * Core execution pipeline with idempotency lock, read-only snapshot generation,
     * Excel building, responsive HTML email transmission, retries, and audit logging.
     */
    static run(options: RunDailyAttendanceReportOptions): Promise<{
        status: 'sent' | 'skipped' | 'failed';
        messageId?: string;
        reason?: string;
        runLogId?: string;
        attempts?: number;
    }>;
    /**
     * Sends a test email of today's report strictly to the requested user's email.
     * Does NOT consume or mutate the daily ReportRunLog idempotency row.
     * Throws an explicit error if mail is disabled, unconfigured, or rejected by SMTP.
     */
    static testSend(options: TestDailyAttendanceReportOptions): Promise<{
        status: 'sent';
        messageId?: string;
        recipient: string;
    }>;
    /**
     * Returns complete system, SMTP, and execution diagnostics for administrative inspection.
     */
    static getDiagnostics(companyId: string): Promise<{
        mailEnabled: boolean;
        mailDryRun: boolean;
        smtpHost: string;
        smtpPort: number;
        smtpSecure: boolean;
        smtpUserConfigured: boolean;
        smtpUserMasked: string | null;
        smtpPassConfigured: boolean;
        cronSecretConfigured: boolean;
        mailFrom: string;
        mailReplyTo: string;
        recentErrors: {
            status: string;
            error: string | null;
            id: string;
            createdAt: Date;
            companyId: string;
            updatedAt: Date;
            startedAt: Date;
            messageId: string | null;
            reportType: string;
            reportDate: Date;
            scheduledFor: Date;
            attempts: number;
            recipients: import("../../prisma/generated/client/runtime/library.js").JsonValue;
            attachmentName: string | null;
            summaryJson: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
            sentAt: Date | null;
            triggeredBy: string;
        }[];
        lastTestAudit: {
            event: string;
            result: string;
            summary: string | null;
            createdAt: Date;
            metadata: any;
        } | null;
    }>;
    /**
     * Iterates through all companies with active schedules and triggers daily attendance reports.
     * Used by the external HTTP cron endpoint and backup in-process timer.
     */
    static triggerAllActiveSchedules(triggeredBy?: 'cron_http' | 'timer'): Promise<{
        total: number;
        results: {
            companyId: string;
            status: string;
            reason?: string;
        }[];
    }>;
}
