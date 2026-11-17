import { Router } from 'express';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { cronLimiter } from '../middleware/rateLimiter.js';
import { logger } from '../utils/logger.js';
import { DailyAttendanceReportService } from '../services/dailyAttendanceReport.service.js';
import { prisma } from '../config/prisma.js';
const router = Router();
/**
 * Constant-time string comparison to defend against timing attacks
 */
function timingSafeEqual(known, provided) {
    if (!known || !provided)
        return false;
    const knownBuffer = Buffer.from(known, 'utf8');
    const providedBuffer = Buffer.from(provided, 'utf8');
    if (knownBuffer.length !== providedBuffer.length) {
        // Constant time dummy compare
        crypto.timingSafeEqual(knownBuffer, knownBuffer);
        return false;
    }
    return crypto.timingSafeEqual(knownBuffer, providedBuffer);
}
/**
 * Returns current IST time components { hour, minute, timeString "HH:mm" }
 */
function getCurrentISTTime() {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).formatToParts(new Date());
    const hour = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10);
    const minute = parseInt(parts.find((p) => p.type === 'minute')?.value || '0', 10);
    const timeString = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    return { hour, minute, timeString };
}
/**
 * Validates if current time is within [sendTime, sendTime + windowHours]
 */
function isWithinSendWindow(sendTime, windowHours = 3) {
    const [targetH, targetM] = sendTime.split(':').map(Number);
    const { hour, minute } = getCurrentISTTime();
    const currentMinutes = hour * 60 + minute;
    const targetMinutes = targetH * 60 + targetM;
    const windowEndMinutes = targetMinutes + windowHours * 60;
    return currentMinutes >= targetMinutes && currentMinutes <= windowEndMinutes;
}
/**
 * POST /api/v1/internal/cron/daily-attendance-report
 * Secured ONLY by header X-Cron-Key matching CRON_SECRET with constant-time comparison.
 * Responds 202 immediately and dispatches asynchronous execution.
 */
router.post('/daily-attendance-report', cronLimiter, async (req, res) => {
    const cronKeyHeader = (req.headers['x-cron-key'] || '');
    const configuredSecret = env.CRON_SECRET;
    if (!configuredSecret || !cronKeyHeader || !timingSafeEqual(configuredSecret, cronKeyHeader)) {
        logger.warn(`[CronRoute] Unauthorized daily attendance cron trigger attempt from ${req.ip}`);
        return res.status(401).json({
            success: false,
            message: 'Unauthorized cron request: invalid or missing X-Cron-Key',
            error: 'UNAUTHORIZED_CRON',
        });
    }
    const force = req.query.force === 'true';
    const companyId = typeof req.query.companyId === 'string' ? req.query.companyId : undefined;
    const istTime = getCurrentISTTime();
    logger.info(`[CronRoute] Daily attendance cron triggered (IST time: ${istTime.timeString}, force: ${force}, companyId: ${companyId || 'all'})`);
    // Respond 202 Accepted immediately so external cURL / hPanel cron does not time out
    res.status(202).json({
        success: true,
        message: 'Daily attendance report execution accepted and dispatched asynchronously',
        status: 'accepted',
        istTime: istTime.timeString,
    });
    // Execute job asynchronously
    setImmediate(async () => {
        try {
            if (companyId) {
                const schedule = await DailyAttendanceReportService.getSchedule(companyId);
                if (!force && !isWithinSendWindow(schedule.sendTime, 3)) {
                    logger.warn(`[CronRoute] Skipped company ${companyId}: current IST ${istTime.timeString} is outside window [${schedule.sendTime} - +3h]`);
                    return;
                }
                await DailyAttendanceReportService.run({
                    companyId,
                    triggeredBy: 'cron_http',
                    force,
                });
            }
            else {
                // Find all active schedules
                const activeSchedules = await prisma.reportSchedule.findMany({
                    where: { reportType: 'daily_attendance', enabled: true },
                });
                for (const schedule of activeSchedules) {
                    if (!force && !isWithinSendWindow(schedule.sendTime, 3)) {
                        logger.info(`[CronRoute] Company ${schedule.companyId} skipped: IST ${istTime.timeString} outside window for schedule time ${schedule.sendTime}`);
                        continue;
                    }
                    try {
                        await DailyAttendanceReportService.run({
                            companyId: schedule.companyId,
                            triggeredBy: 'cron_http',
                            force,
                        });
                    }
                    catch (companyErr) {
                        logger.error(`[CronRoute] Error processing company ${schedule.companyId}: ${companyErr.message}`);
                    }
                }
            }
        }
        catch (err) {
            logger.error(`[CronRoute] Asynchronous cron worker error: ${err.message}`);
        }
    });
});
export default router;
