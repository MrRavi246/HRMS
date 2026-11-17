import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { MailService } from './mail.service.js';
import { AuditService } from './audit.service.js';
import { NotificationService } from './notification.service.js';
import { getDailyAttendanceSnapshot, generateAttendanceExcelWorkbook, buildAttendanceEmailContent, } from '../utils/attendanceSnapshot.js';
const DEFAULT_RECIPIENTS = ['info@cmkindia.com', 'hr@cmkindia.com', 'rahul.maru@cmkindia.com'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function getTodayISTString() {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    return `${year}-${month}-${day}`;
}
function formatReadableDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
    });
}
function parseDateOnly(dateStr) {
    return new Date(`${dateStr}T00:00:00.000Z`);
}
function sanitizeAndValidateEmails(emails) {
    if (!Array.isArray(emails))
        return [];
    const valid = emails
        .map((e) => (typeof e === 'string' ? e.trim().toLowerCase() : ''))
        .filter((e) => EMAIL_REGEX.test(e));
    return Array.from(new Set(valid)).slice(0, 20);
}
export class DailyAttendanceReportService {
    /**
     * Retrieves the report schedule for a company, auto-creating a disabled default if none exists.
     */
    static async getSchedule(companyId) {
        let schedule = await prisma.reportSchedule.findUnique({
            where: {
                companyId_reportType: {
                    companyId,
                    reportType: 'daily_attendance',
                },
            },
        });
        if (!schedule) {
            schedule = await prisma.reportSchedule.create({
                data: {
                    companyId,
                    reportType: 'daily_attendance',
                    enabled: false,
                    sendTime: '10:30',
                    timezone: 'Asia/Kolkata',
                    toEmails: DEFAULT_RECIPIENTS,
                    ccEmails: [],
                    mode: 'today_snapshot_plus_previous_final',
                    sendOnHolidays: true,
                },
            });
        }
        return schedule;
    }
    /**
     * Updates schedule settings for daily attendance report
     */
    static async updateSchedule(companyId, input, actorId) {
        const existing = await this.getSchedule(companyId);
        const updateData = {};
        if (typeof input.enabled === 'boolean') {
            updateData.enabled = input.enabled;
        }
        if (typeof input.sendTime === 'string') {
            const trimmed = input.sendTime.trim();
            if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(trimmed)) {
                throw new Error('Invalid sendTime format. Expected HH:mm in 24-hour format (e.g. 10:30)');
            }
            updateData.sendTime = trimmed;
        }
        if (Array.isArray(input.toEmails)) {
            const sanitized = sanitizeAndValidateEmails(input.toEmails);
            if (input.enabled && sanitized.length === 0) {
                throw new Error('At least one valid recipient email is required when schedule is enabled');
            }
            updateData.toEmails = sanitized;
        }
        if (Array.isArray(input.ccEmails)) {
            updateData.ccEmails = sanitizeAndValidateEmails(input.ccEmails);
        }
        if (typeof input.mode === 'string') {
            updateData.mode = input.mode.trim();
        }
        if (typeof input.sendOnHolidays === 'boolean') {
            updateData.sendOnHolidays = input.sendOnHolidays;
        }
        if (actorId) {
            updateData.updatedById = actorId;
        }
        const updated = await prisma.reportSchedule.update({
            where: { id: existing.id },
            data: updateData,
        });
        // Record enterprise audit log
        await AuditService.record({
            companyId,
            actorId,
            category: 'reports',
            action: 'settings_update',
            event: 'daily_attendance_report_schedule_updated',
            targetType: 'report_schedule',
            targetId: updated.id,
            summary: `Updated daily attendance report schedule (enabled: ${updated.enabled}, time: ${updated.sendTime})`,
            previousState: {
                enabled: existing.enabled,
                sendTime: existing.sendTime,
                toEmails: existing.toEmails,
                ccEmails: existing.ccEmails,
                sendOnHolidays: existing.sendOnHolidays,
            },
            newState: {
                enabled: updated.enabled,
                sendTime: updated.sendTime,
                toEmails: updated.toEmails,
                ccEmails: updated.ccEmails,
                sendOnHolidays: updated.sendOnHolidays,
            },
            result: 'success',
        });
        return updated;
    }
    /**
     * Retrieves execution history logs
     */
    static async getHistory(companyId, limit = 60) {
        return prisma.reportRunLog.findMany({
            where: {
                companyId,
                reportType: 'daily_attendance',
            },
            orderBy: { createdAt: 'desc' },
            take: Math.min(limit, 100),
        });
    }
    /**
     * Core execution pipeline with idempotency lock, read-only snapshot generation,
     * Excel building, responsive HTML email transmission, retries, and audit logging.
     */
    static async run(options) {
        const { companyId, triggeredBy, force = false, actorId } = options;
        const dateStr = options.reportDate || getTodayISTString();
        const reportDate = parseDateOnly(dateStr);
        // 1. Fetch Schedule
        const schedule = await this.getSchedule(companyId);
        // If triggered by automatic cron or background timer, verify schedule is enabled
        if (!force && (triggeredBy === 'cron_http' || triggeredBy === 'timer')) {
            if (!schedule.enabled) {
                logger.info(`[DailyAttendanceReport] Company ${companyId} report skipped: schedule disabled`);
                return { status: 'skipped', reason: 'schedule_disabled' };
            }
        }
        // 2. Idempotency Lock on ReportRunLog
        let runLog = await prisma.reportRunLog.findUnique({
            where: {
                companyId_reportType_reportDate: {
                    companyId,
                    reportType: 'daily_attendance',
                    reportDate,
                },
            },
        });
        if (runLog) {
            if (runLog.status === 'sent' && !force) {
                logger.info(`[DailyAttendanceReport] Report for ${companyId} on ${dateStr} already sent`);
                return {
                    status: 'skipped',
                    reason: 'already_sent',
                    runLogId: runLog.id,
                    messageId: runLog.messageId || undefined,
                };
            }
            if (runLog.status === 'sending') {
                const elapsedMs = Date.now() - new Date(runLog.startedAt).getTime();
                // If an execution is active and younger than 10 minutes, prevent duplicate runs
                if (elapsedMs < 10 * 60 * 1000 && !force) {
                    logger.warn(`[DailyAttendanceReport] Report for ${companyId} on ${dateStr} currently sending (age: ${Math.round(elapsedMs / 1000)}s)`);
                    return { status: 'skipped', reason: 'in_progress', runLogId: runLog.id };
                }
            }
            // Check max attempts (3)
            if (runLog.status === 'failed' && runLog.attempts >= 3 && !force && triggeredBy === 'retry') {
                logger.warn(`[DailyAttendanceReport] Report for ${companyId} on ${dateStr} exceeded max 3 attempts`);
                return { status: 'failed', reason: 'max_attempts_exceeded', runLogId: runLog.id, attempts: runLog.attempts };
            }
            // Claim row for new / retried run
            runLog = await prisma.reportRunLog.update({
                where: { id: runLog.id },
                data: {
                    status: 'sending',
                    attempts: { increment: 1 },
                    startedAt: new Date(),
                    triggeredBy,
                    error: null,
                },
            });
        }
        else {
            // First attempt claim
            runLog = await prisma.reportRunLog.create({
                data: {
                    companyId,
                    reportType: 'daily_attendance',
                    reportDate,
                    scheduledFor: new Date(),
                    status: 'sending',
                    attempts: 1,
                    recipients: [],
                    triggeredBy,
                    startedAt: new Date(),
                },
            });
        }
        // 3. Resolve and validate recipient emails
        const toEmails = sanitizeAndValidateEmails(schedule.toEmails);
        const ccEmails = sanitizeAndValidateEmails(schedule.ccEmails);
        const allRecipients = Array.from(new Set([...toEmails, ...ccEmails]));
        if (toEmails.length === 0) {
            const errMessage = 'No valid recipient email addresses configured in schedule';
            await prisma.reportRunLog.update({
                where: { id: runLog.id },
                data: { status: 'failed', error: errMessage },
            });
            return { status: 'failed', reason: errMessage, runLogId: runLog.id };
        }
        // 4. Generate Read-Only Attendance Snapshot
        try {
            logger.info(`[DailyAttendanceReport] Generating read-only snapshot for ${companyId} on ${dateStr}...`);
            const snapshot = await getDailyAttendanceSnapshot({
                companyId,
                dateStr,
            });
            // Holiday check: if not sending on holidays and today is a holiday across all branches
            if (!force && !schedule.sendOnHolidays && (triggeredBy === 'cron_http' || triggeredBy === 'timer')) {
                if (snapshot.isHolidayToday) {
                    logger.info(`[DailyAttendanceReport] Today is a company holiday (${snapshot.holidayName}) and sendOnHolidays=false. Skipping.`);
                    await prisma.reportRunLog.update({
                        where: { id: runLog.id },
                        data: {
                            status: 'skipped',
                            summaryJson: snapshot.todaySummary,
                            error: `Skipped: Company holiday (${snapshot.holidayName || 'Holiday'})`,
                        },
                    });
                    return { status: 'skipped', reason: 'company_holiday', runLogId: runLog.id };
                }
            }
            // 5. Generate Excel Workbook and Email HTML/Text
            const excelBuffer = generateAttendanceExcelWorkbook(snapshot);
            const emailContent = buildAttendanceEmailContent(snapshot);
            const attachmentFilename = `CMK_Attendance_${dateStr}.xlsx`;
            const readableDate = formatReadableDate(dateStr);
            const subject = `Daily Attendance Report - ${readableDate} (as of ${snapshot.asOfTime})`;
            // 6. Send Mail via Nodemailer
            const mailResult = await MailService.sendMail({
                to: toEmails,
                cc: ccEmails.length > 0 ? ccEmails : undefined,
                subject,
                html: emailContent.html,
                text: emailContent.text,
                attachments: [
                    {
                        filename: attachmentFilename,
                        content: excelBuffer,
                        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    },
                ],
            });
            // 7. Update RunLog on Success
            const completedLog = await prisma.reportRunLog.update({
                where: { id: runLog.id },
                data: {
                    status: 'sent',
                    sentAt: new Date(),
                    messageId: mailResult.messageId || 'mock-id',
                    attachmentName: attachmentFilename,
                    recipients: allRecipients,
                    summaryJson: snapshot.todaySummary,
                    error: null,
                },
            });
            // Record enterprise audit log
            await AuditService.record({
                companyId,
                actorId,
                category: 'reports',
                action: 'generate',
                event: 'daily_attendance_report_sent',
                targetType: 'report_run_log',
                targetId: completedLog.id,
                summary: `Daily attendance report for ${dateStr} successfully sent to ${toEmails.join(', ')}`,
                result: 'success',
                metadata: {
                    reportDate: dateStr,
                    recipients: allRecipients,
                    messageId: mailResult.messageId,
                    totalEmployees: snapshot.todaySummary.totalEmployees,
                    present: snapshot.todaySummary.present,
                    late: snapshot.todaySummary.late,
                    notPunched: snapshot.todaySummary.notPunched,
                },
            });
            logger.info(`[DailyAttendanceReport] Report successfully sent for ${companyId} on ${dateStr} (MessageId: ${mailResult.messageId})`);
            return {
                status: 'sent',
                messageId: mailResult.messageId,
                runLogId: completedLog.id,
                attempts: runLog.attempts,
            };
        }
        catch (err) {
            const currentAttempts = runLog.attempts;
            const errorMessage = err?.message || 'Unknown error occurred while generating/sending report';
            logger.error(`[DailyAttendanceReport] Execution failed on attempt ${currentAttempts}: ${errorMessage}`);
            await prisma.reportRunLog.update({
                where: { id: runLog.id },
                data: {
                    status: 'failed',
                    error: errorMessage,
                },
            });
            // Retry mechanism with exponential backoff (1m, 5m, 15m) without blocking the response
            if (currentAttempts < 3) {
                const backoffMs = currentAttempts === 1 ? 60 * 1000 : currentAttempts === 2 ? 5 * 60 * 1000 : 15 * 60 * 1000;
                logger.info(`[DailyAttendanceReport] Scheduling retry #${currentAttempts + 1} in ${Math.round(backoffMs / 1000)}s`);
                setTimeout(() => {
                    DailyAttendanceReportService.run({
                        companyId,
                        reportDate: dateStr,
                        triggeredBy: 'retry',
                        force: true,
                    }).catch((retryErr) => {
                        logger.error(`[DailyAttendanceReport] Background retry #${currentAttempts + 1} error: ${retryErr.message}`);
                    });
                }, backoffMs).unref();
            }
            else {
                // Final failure after 3 attempts: notify Super Admins & HR Managers and record audit log
                try {
                    const adminUsers = await prisma.user.findMany({
                        where: {
                            companyId,
                            status: 'active',
                            role: {
                                name: { in: ['super_admin', 'hr_manager', 'admin'] },
                            },
                        },
                        select: { id: true },
                    });
                    if (adminUsers.length > 0) {
                        await NotificationService.createForUsers(companyId, adminUsers.map((u) => u.id), {
                            type: 'system_alert',
                            title: 'Daily Attendance Report Delivery Failed',
                            body: `The automated daily attendance report for ${dateStr} failed after 3 attempts: ${errorMessage}`,
                            entityType: 'report_schedule',
                            entityId: schedule.id,
                            channelId: 'admin',
                        });
                    }
                    await AuditService.record({
                        companyId,
                        actorId,
                        category: 'reports',
                        action: 'generate',
                        event: 'daily_attendance_report_failed',
                        targetType: 'report_run_log',
                        targetId: runLog.id,
                        summary: `Daily attendance report for ${dateStr} failed after 3 attempts: ${errorMessage}`,
                        result: 'failed',
                        metadata: {
                            reportDate: dateStr,
                            attempts: currentAttempts,
                            error: errorMessage,
                        },
                    });
                }
                catch (notifErr) {
                    logger.error(`[DailyAttendanceReport] Failed to create failure alert notifications: ${notifErr.message}`);
                }
            }
            return {
                status: 'failed',
                reason: errorMessage,
                runLogId: runLog.id,
                attempts: currentAttempts,
            };
        }
    }
    /**
     * Sends a test email of today's report strictly to the requested user's email.
     * Does NOT consume or mutate the daily ReportRunLog idempotency row.
     * Throws an explicit error if mail is disabled, unconfigured, or rejected by SMTP.
     */
    static async testSend(options) {
        const { companyId, recipientEmail, actorId } = options;
        const sanitizedEmail = recipientEmail.trim().toLowerCase();
        if (!EMAIL_REGEX.test(sanitizedEmail)) {
            throw new Error(`Invalid recipient email address for test send: "${recipientEmail}"`);
        }
        // Explicit pre-flight environment checks
        const isMailEnabled = Boolean(env.MAIL_ENABLED || process.env.MAIL_ENABLED === 'true');
        if (!isMailEnabled) {
            throw new Error('Email sending is disabled: MAIL_ENABLED is set to false in server environment. Please set MAIL_ENABLED=true in backend/.env to allow outgoing emails.');
        }
        const smtpUser = env.SMTP_USER?.trim() || '';
        if (!smtpUser) {
            throw new Error('SMTP_USER is not configured in backend/.env. Please specify your Hostinger email address (e.g. attendance@cmkhr.com).');
        }
        const smtpPass = env.SMTP_PASS?.trim() || '';
        if (!smtpPass) {
            throw new Error('SMTP_PASS is not configured in backend/.env. Please specify your Hostinger email password.');
        }
        const dateStr = getTodayISTString();
        logger.info(`[DailyAttendanceReport] Generating test report for ${companyId} to ${sanitizedEmail}...`);
        try {
            const snapshot = await getDailyAttendanceSnapshot({
                companyId,
                dateStr,
            });
            const excelBuffer = generateAttendanceExcelWorkbook(snapshot);
            const emailContent = buildAttendanceEmailContent(snapshot);
            const attachmentFilename = `CMK_Attendance_TEST_${dateStr}.xlsx`;
            const readableDate = formatReadableDate(dateStr);
            const subject = `[TEST] Daily Attendance Report - ${readableDate} (as of ${snapshot.asOfTime})`;
            const mailResult = await MailService.sendMail({
                to: [sanitizedEmail],
                subject,
                html: emailContent.html,
                text: emailContent.text,
                requireLive: true,
                attachments: [
                    {
                        filename: attachmentFilename,
                        content: excelBuffer,
                        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    },
                ],
            });
            // Record audit log for test send
            await AuditService.record({
                companyId,
                actorId,
                category: 'reports',
                action: 'export',
                event: 'daily_attendance_report_test_sent',
                summary: `Test attendance report for ${dateStr} sent to ${sanitizedEmail}`,
                result: 'success',
                metadata: {
                    recipient: sanitizedEmail,
                    messageId: mailResult.messageId,
                },
            });
            return {
                status: 'sent',
                messageId: mailResult.messageId,
                recipient: sanitizedEmail,
            };
        }
        catch (err) {
            const faultMessage = err?.message || 'Unknown SMTP error occurred during test send';
            logger.error(`[DailyAttendanceReport] Test send to ${sanitizedEmail} failed: ${faultMessage}`);
            await AuditService.record({
                companyId,
                actorId,
                category: 'reports',
                action: 'export',
                event: 'daily_attendance_report_test_failed',
                summary: `Test attendance report failed for ${sanitizedEmail}: ${faultMessage}`,
                result: 'failed',
                metadata: {
                    recipient: sanitizedEmail,
                    error: faultMessage,
                },
            });
            throw new Error(faultMessage);
        }
    }
    /**
     * Returns complete system, SMTP, and execution diagnostics for administrative inspection.
     */
    static async getDiagnostics(companyId) {
        const isMailEnabled = Boolean(env.MAIL_ENABLED || process.env.MAIL_ENABLED === 'true');
        const isDryRun = Boolean(env.MAIL_DRY_RUN || process.env.MAIL_DRY_RUN === 'true');
        const hasSmtpUser = Boolean(env.SMTP_USER && env.SMTP_USER.trim().length > 0);
        const hasSmtpPass = Boolean(env.SMTP_PASS && env.SMTP_PASS.trim().length > 0);
        const hasCronSecret = Boolean(env.CRON_SECRET && env.CRON_SECRET.trim().length > 0);
        const maskedUser = env.SMTP_USER && env.SMTP_USER.trim().length > 0
            ? env.SMTP_USER.includes('@')
                ? `${env.SMTP_USER.slice(0, 3)}***@${env.SMTP_USER.split('@')[1]}`
                : `${env.SMTP_USER.slice(0, 3)}***`
            : null;
        // Fetch recent failed / skipped runs
        const recentErrors = await prisma.reportRunLog.findMany({
            where: {
                companyId,
                reportType: 'daily_attendance',
                OR: [
                    { status: 'failed' },
                    { status: 'skipped' },
                    { error: { not: null } },
                ],
            },
            orderBy: { createdAt: 'desc' },
            take: 20,
        });
        // Fetch last test send audit log
        const lastTestAudit = await prisma.auditLog.findFirst({
            where: {
                companyId,
                event: { in: ['daily_attendance_report_test_sent', 'daily_attendance_report_test_failed'] },
            },
            orderBy: { createdAt: 'desc' },
        });
        return {
            mailEnabled: isMailEnabled,
            mailDryRun: isDryRun,
            smtpHost: env.SMTP_HOST || 'smtp.hostinger.com',
            smtpPort: env.SMTP_PORT || 465,
            smtpSecure: env.SMTP_SECURE !== false,
            smtpUserConfigured: hasSmtpUser,
            smtpUserMasked: maskedUser,
            smtpPassConfigured: hasSmtpPass,
            cronSecretConfigured: hasCronSecret,
            mailFrom: env.MAIL_FROM || 'CMK Attendance <attendance@cmkhr.com>',
            mailReplyTo: env.MAIL_REPLY_TO || 'hr@cmkindia.com',
            recentErrors,
            lastTestAudit: lastTestAudit
                ? {
                    event: lastTestAudit.event,
                    result: lastTestAudit.result,
                    summary: lastTestAudit.summary,
                    createdAt: lastTestAudit.createdAt,
                    metadata: lastTestAudit.metadata || lastTestAudit.payload || {},
                }
                : null,
        };
    }
    /**
     * Iterates through all companies with active schedules and triggers daily attendance reports.
     * Used by the external HTTP cron endpoint and backup in-process timer.
     */
    static async triggerAllActiveSchedules(triggeredBy = 'cron_http') {
        const activeSchedules = await prisma.reportSchedule.findMany({
            where: {
                reportType: 'daily_attendance',
                enabled: true,
            },
        });
        logger.info(`[DailyAttendanceReport] Triggering active schedules for ${activeSchedules.length} companies (source: ${triggeredBy})`);
        const results = [];
        for (const schedule of activeSchedules) {
            try {
                const res = await this.run({
                    companyId: schedule.companyId,
                    triggeredBy,
                });
                results.push({ companyId: schedule.companyId, status: res.status, reason: res.reason });
            }
            catch (err) {
                results.push({ companyId: schedule.companyId, status: 'failed', reason: err.message });
            }
        }
        return {
            total: activeSchedules.length,
            results,
        };
    }
}
