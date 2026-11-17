import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
import { DailyAttendanceReportService } from '../services/dailyAttendanceReport.service.js';
import { MailService } from '../services/mail.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { logger } from '../utils/logger.js';
const router = Router();
// Protect all report schedule management routes
router.use(authenticate);
router.use(authorize(['super_admin', 'hr_manager', 'admin']));
/**
 * GET /api/v1/admin/report-schedules/daily-attendance
 * Retrieves the current daily attendance report schedule
 */
router.get('/daily-attendance', async (req, res) => {
    try {
        const companyId = req.user.companyId;
        const schedule = await DailyAttendanceReportService.getSchedule(companyId);
        return sendSuccess(res, schedule, 'Report schedule fetched successfully');
    }
    catch (err) {
        logger.error(`[ReportScheduleRoute] GET /daily-attendance error: ${err.message}`);
        return sendError(res, 'Failed to fetch report schedule', 500);
    }
});
/**
 * PUT /api/v1/admin/report-schedules/daily-attendance
 * Updates the daily attendance report schedule
 */
router.put('/daily-attendance', async (req, res) => {
    try {
        const companyId = req.user.companyId;
        const actorId = req.user.id;
        const { enabled, sendTime, toEmails, ccEmails, mode, sendOnHolidays } = req.body;
        const updated = await DailyAttendanceReportService.updateSchedule(companyId, {
            enabled,
            sendTime,
            toEmails,
            ccEmails,
            mode,
            sendOnHolidays,
        }, actorId);
        return sendSuccess(res, updated, 'Report schedule updated successfully');
    }
    catch (err) {
        logger.error(`[ReportScheduleRoute] PUT /daily-attendance error: ${err.message}`);
        return sendError(res, err.message || 'Failed to update report schedule', 400);
    }
});
/**
 * POST /api/v1/admin/report-schedules/daily-attendance/test
 * Sends a test report ONLY to the authenticated administrator's email address.
 * Does not block or consume the daily scheduled run.
 */
router.post('/daily-attendance/test', async (req, res) => {
    try {
        const companyId = req.user.companyId;
        const actorId = req.user.id;
        const userEmail = req.user.email;
        if (!userEmail) {
            return sendError(res, 'Logged in administrator does not have a valid email configured', 400);
        }
        const result = await DailyAttendanceReportService.testSend({
            companyId,
            recipientEmail: userEmail,
            actorId,
        });
        return sendSuccess(res, result, `Test report sent successfully to ${userEmail}`);
    }
    catch (err) {
        logger.error(`[ReportScheduleRoute] POST /daily-attendance/test error: ${err.message}`);
        return sendError(res, err.message || 'Failed to send test report', 500);
    }
});
/**
 * POST /api/v1/admin/report-schedules/daily-attendance/run
 * Manual trigger for today's report to configured recipients.
 * Requires { confirm: true } in body. Optional { force: true }.
 */
router.post('/daily-attendance/run', async (req, res) => {
    try {
        const companyId = req.user.companyId;
        const actorId = req.user.id;
        const { confirm, force } = req.body;
        if (confirm !== true) {
            return sendError(res, 'Explicit confirmation required. Please pass { confirm: true } to trigger manual run.', 400);
        }
        const result = await DailyAttendanceReportService.run({
            companyId,
            triggeredBy: 'manual',
            force: force === true,
            actorId,
        });
        return sendSuccess(res, result, 'Manual report run executed successfully');
    }
    catch (err) {
        logger.error(`[ReportScheduleRoute] POST /daily-attendance/run error: ${err.message}`);
        return sendError(res, err.message || 'Failed to execute manual report run', 500);
    }
});
/**
 * GET /api/v1/admin/report-schedules/daily-attendance/history
 * Fetches recent execution history logs (last 60 runs)
 */
router.get('/daily-attendance/history', async (req, res) => {
    try {
        const companyId = req.user.companyId;
        const history = await DailyAttendanceReportService.getHistory(companyId, 60);
        return sendSuccess(res, history, 'Report execution history fetched successfully');
    }
    catch (err) {
        logger.error(`[ReportScheduleRoute] GET /daily-attendance/history error: ${err.message}`);
        return sendError(res, 'Failed to fetch report execution history', 500);
    }
});
/**
 * GET /api/v1/admin/report-schedules/daily-attendance/diagnostics
 * Fetches SMTP environment status, configuration checks, and recent failure logs.
 */
router.get('/daily-attendance/diagnostics', async (req, res) => {
    try {
        const companyId = req.user.companyId;
        const diagnostics = await DailyAttendanceReportService.getDiagnostics(companyId);
        return sendSuccess(res, diagnostics, 'Diagnostics fetched successfully');
    }
    catch (err) {
        logger.error(`[ReportScheduleRoute] GET /daily-attendance/diagnostics error: ${err.message}`);
        return sendError(res, 'Failed to fetch diagnostics', 500);
    }
});
/**
 * POST /api/v1/admin/report-schedules/daily-attendance/verify-smtp
 * Directly tests TCP/TLS handshake and SMTP authentication with Hostinger.
 */
router.post('/daily-attendance/verify-smtp', async (_req, res) => {
    try {
        const result = await MailService.verifyConnection();
        if (!result.verified) {
            return sendError(res, result.fault || 'SMTP verification failed', 400, result);
        }
        return sendSuccess(res, result, result.message || 'SMTP verified successfully');
    }
    catch (err) {
        logger.error(`[ReportScheduleRoute] POST /daily-attendance/verify-smtp error: ${err.message}`);
        return sendError(res, err.message || 'Failed to verify SMTP connection', 500);
    }
});
export default router;
