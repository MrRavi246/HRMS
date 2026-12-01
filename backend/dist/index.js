import './bootstrap-env.js';
import http from 'http';
import { SocketService } from './services/socket.service.js';
import express from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { globalLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { logger } from './utils/logger.js';
import apiRoutes from './routes/index.js';
import { authenticate } from './middleware/auth.middleware.js';
import { AttendanceService } from './services/attendance.service.js';
import { NotificationService } from './services/notification.service.js';
import { InterviewService } from './services/interview.service.js';
import { EmployeeService } from './services/employee.service.js';
import { LeaveAccrualService } from './services/leaveAccrual.service.js';
import { LeaveService } from './services/leave.service.js';
import { DailyAttendanceReportService } from './services/dailyAttendanceReport.service.js';
import { prisma } from './config/prisma.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
// Trust reverse proxy (Hostinger LiteSpeed / Nginx / CDN) for accurate client IP and protocol detection
app.set('trust proxy', 1);
// Security Headers via Helmet
app.use(helmet({
    contentSecurityPolicy: false, // Allow client development & cross-origin embeddings
    crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
// Disable QUIC / HTTP/3 advertising to prevent browser ERR_QUIC_PROTOCOL_ERROR
// Forces browsers to use stable, reliable HTTP/2 and HTTP/1.1 over TCP
app.use((_req, res, next) => {
    res.setHeader('Alt-Svc', 'clear');
    next();
});
// Dynamic CORS Configuration (supports comma-separated origins e.g. "https://cmkhr.com,https://www.cmkhr.com")
const envOrigins = (env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
const defaultOrigins = [
    'https://cmkhr.com',
    'https://www.cmkhr.com',
    'http://cmkhr.com',
    'http://www.cmkhr.com',
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'http://localhost:8081',
    'http://localhost:8082',
    'http://localhost:8083',
    'http://localhost:19000',
    'http://localhost:19006',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
    'http://127.0.0.1:5175',
    'http://127.0.0.1:8081',
    'http://127.0.0.1:8082',
];
const allowedOrigins = Array.from(new Set([...envOrigins, ...defaultOrigins]));
const corsOptions = {
    origin: (origin, callback) => {
        // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
        if (!origin)
            return callback(null, true);
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        // Dynamically allow any port on localhost, 127.0.0.1, or local LAN network (Expo Go / physical tablets)
        const isLocalOrLan = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(origin);
        if (isLocalOrLan) {
            return callback(null, true);
        }
        // Do NOT throw an Error: return false gracefully to prevent preflight HTTP 500 crash
        return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
        'Content-Type',
        'Authorization',
        'Accept',
        'X-Requested-With',
        'X-App-Source',
        'X-Kiosk-Device-Id',
        'X-Cron-Key',
    ],
    optionsSuccessStatus: 204,
    maxAge: 86400,
};
app.use(cors(corsOptions));
// Handle preflight OPTIONS requests immediately before rate limiters & auth
app.options('*', cors(corsOptions));
// Response Compression (gzip/deflate) — reduces API payload sizes by ~70%
// Skip /socket.io paths so Engine.IO long-polling/upgrades are never buffered or mangled by middleware.
app.use(compression({
    filter: (req, res) => {
        if (req.originalUrl.startsWith('/socket.io'))
            return false;
        return compression.filter(req, res);
    },
}));
// Request Parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
// Global Rate Limiting
app.use(globalLimiter);
// Request Logging Middleware
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        logger.info(`${req.method} ${req.originalUrl} [${res.statusCode}] - ${duration}ms`);
    });
    next();
});
// API Routes
app.use('/api/v1', apiRoutes);
// Public CMK Card Logo endpoint
app.get(['/cmk-card-logo.png', '/api/v1/cmk-card-logo.png'], (_req, res) => {
    const candidatePaths = [
        path.resolve(__dirname, '../../uploads/CMK LOGO (1).png'),
        path.resolve(__dirname, '../uploads/cmk-card-logo.png'),
        path.resolve(process.cwd(), 'uploads/cmk-card-logo.png'),
        path.resolve(process.cwd(), 'cmk-card-logo.png'),
        path.resolve(process.cwd(), '../uploads/CMK LOGO (1).png'),
    ];
    const target = candidatePaths.find((p) => fs.existsSync(p));
    if (target) {
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.sendFile(target);
    }
    return res.status(404).send('Logo not found');
});
// Block direct static access to private storage (e.g. /uploads/private/resumes)
app.use('/uploads/private', (_req, res) => {
    res.status(403).json({ success: false, message: 'Access denied: private files cannot be accessed directly' });
});
// Protected Uploads Serving for Proofs and Attachments (Requires Active Authenticated Session)
const uploadsDir = path.resolve(env.STORAGE_PATH || 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', authenticate, express.static(uploadsDir));
// Static Client Asset Serving & SPA Routing (Production & Unified Server Mode)
const candidateStaticPaths = [
    process.env.CLIENT_DIST_PATH,
    path.resolve(__dirname, '../../dist'),
    path.resolve(__dirname, '../dist'),
    path.resolve(process.cwd(), 'dist'),
    path.resolve(process.cwd(), '../dist'),
    path.resolve(process.cwd(), 'public_html'),
].filter(Boolean);
const staticPath = candidateStaticPaths.find((p) => fs.existsSync(p) && fs.existsSync(path.join(p, 'index.html')));
if (staticPath) {
    logger.info(`📁 Serving static frontend SPA from: ${staticPath}`);
    // Hashed assets (JS/CSS in /assets/) get aggressive caching; index.html must not be cached
    app.use('/assets', express.static(path.join(staticPath, 'assets'), { maxAge: '1y', immutable: true }));
    app.use(express.static(staticPath, { maxAge: 0 }));
    // SPA Fallback: Route all non-API requests to index.html
    app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) {
            return next();
        }
        res.sendFile(path.join(staticPath, 'index.html'));
    });
}
else {
    // Pure API Server Mode (e.g. api.cmkhr.com subdomain)
    app.get(['/', '/api'], (req, res) => {
        res.status(200).json({
            status: 'healthy',
            service: 'CMK HRMS Enterprise REST API (Node.js + Express + Prisma)',
            version: '1.0.0',
            endpoints: {
                health: '/api/v1/health',
                api: '/api/v1',
            },
        });
    });
}
// 404 Not Found Handler for unmatched API routes
app.use(notFoundHandler);
// Centralized Error Handler
app.use(errorHandler);
// Initialize HTTP & WebSocket Server
const httpServer = http.createServer(app);
// Ensure Node's keepAliveTimeout exceeds reverse proxy / CDN timeouts (~60s)
// so keep-alive connections aren't dropped mid-stream (prevents HTTP/2 & QUIC resets).
httpServer.keepAliveTimeout = 65_000;
httpServer.headersTimeout = 66_000;
httpServer.requestTimeout = 120_000;
SocketService.init(httpServer, allowedOrigins);
const portNumber = Number(env.PORT);
const server = !isNaN(portNumber) && portNumber > 0
    ? httpServer.listen(portNumber, '0.0.0.0', () => {
        logger.info(`🚀 CMK HRMS Express & WebSocket Server running on http://0.0.0.0:${portNumber}`);
        logger.info(`📋 Health check available at /api/v1/health`);
    })
    : httpServer.listen(env.PORT, () => {
        logger.info(`🚀 CMK HRMS Express & WebSocket Server running on ${env.PORT}`);
        logger.info(`📋 Health check available at /api/v1/health`);
    });
// Daily Automated End-of-Day (EOD) Attendance Cron Scheduler (Upgrade 2)
// Also flags missed punch-outs (punchIn present but punchOut missing) per feature spec.
let lastEodRunDate = '';
const eodTimer = setInterval(async () => {
    try {
        const nowIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        const hours = nowIST.getHours();
        const minutes = nowIST.getMinutes();
        const dateStr = nowIST.toISOString().split('T')[0];
        // Trigger at 23:55 (11:55 PM IST) once per day
        if (hours === 23 && minutes >= 55 && lastEodRunDate !== dateStr) {
            lastEodRunDate = dateStr;
            logger.info(`[EOD Cron] Starting Automated End-of-Day Attendance Processing for ${dateStr}...`);
            const companies = await prisma.company.findMany({ select: { id: true } });
            for (const comp of companies) {
                const res = await AttendanceService.autoCloseDay(comp.id);
                logger.info(`[EOD Cron] Company ${comp.id} autoCloseDay completed: ${JSON.stringify(res)}`);
                // After EOD, also flag any remaining stale open punches (belt-and-suspenders)
                const { flaggedCount } = await AttendanceService.flagStaleOpenPunches(comp.id);
                if (flaggedCount > 0) {
                    logger.info(`[EOD Cron] Company ${comp.id}: flagged ${flaggedCount} missed punch-out(s)`);
                    // Notify connected dashboards via Socket.io
                    try {
                        SocketService.emitToCompany(comp.id, 'missed_punch_outs_updated', { flaggedCount });
                    }
                    catch (_) { }
                }
            }
        }
    }
    catch (cronErr) {
        logger.error(`[EOD Cron] Execution error: ${cronErr.message}`);
    }
}, 60 * 1000);
eodTimer.unref();
// Hourly catch-up: flag stale open punches from any previous day that may have been missed
// (e.g. server was down at midnight, or a new date boundary just passed).
const missedPunchCatchUpTimer = setInterval(async () => {
    try {
        const { flaggedCount } = await AttendanceService.flagStaleOpenPunches();
        if (flaggedCount > 0) {
            logger.info(`[MissedPunch CatchUp] Hourly job flagged ${flaggedCount} stale open punch(es) across all companies`);
        }
    }
    catch (err) {
        logger.error(`[MissedPunch CatchUp] Hourly execution error: ${err.message}`);
    }
}, 60 * 60 * 1000); // every 60 minutes
missedPunchCatchUpTimer.unref();
// Boot-time catch-up: run once 30 seconds after server starts to cover any missed midnight boundary
setTimeout(async () => {
    try {
        const { flaggedCount } = await AttendanceService.flagStaleOpenPunches();
        if (flaggedCount > 0) {
            logger.info(`[MissedPunch Boot] Boot-time catch-up flagged ${flaggedCount} stale open punch(es)`);
        }
    }
    catch (err) {
        logger.error(`[MissedPunch Boot] Boot-time catch-up error: ${err.message}`);
    }
}, 30 * 1000).unref();
// Boot-time attendance rule normalization catch-up (late in / early out -> half_day, approved 1-hr permission grace)
setTimeout(async () => {
    try {
        const summary = await AttendanceService.recalculateAttendanceStatuses();
        if (summary.updated > 0) {
            logger.info(`[AttendanceRecalc Boot] Updated ${summary.updated}/${summary.scanned} historical attendance row(s) (toHalfDay=${summary.toHalfDay}, toPresent=${summary.toPresent})`);
        }
    }
    catch (err) {
        logger.error(`[AttendanceRecalc Boot] Boot-time recalculation error: ${err.message}`);
    }
}, 10 * 1000).unref();
// Monthly Leave Accrual: On the 1st of EVERY month at 00:05 IST, credit 1.5 leave days to every eligible employee
let lastAccrualRunPeriod = '';
const leaveAccrualTimer = setInterval(async () => {
    try {
        const nowIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        const day = nowIST.getDate();
        const hours = nowIST.getHours();
        const minutes = nowIST.getMinutes();
        const periodKey = `${nowIST.getFullYear()}-${String(nowIST.getMonth() + 1).padStart(2, '0')}`;
        if (day === 1 && hours === 0 && minutes >= 5 && lastAccrualRunPeriod !== periodKey) {
            lastAccrualRunPeriod = periodKey;
            logger.info(`[Leave Accrual Cron] Starting Monthly Leave Accrual for period ${periodKey}...`);
            const results = await LeaveAccrualService.runMonthlyAccrual({ periodKey, source: 'monthly_job' });
            logger.info(`[Leave Accrual Cron] Completed: ${JSON.stringify(results.map((r) => ({ company: r.companyName, credited: r.creditedCount, already: r.skippedAlreadyCredited })))}`);
        }
    }
    catch (err) {
        logger.error(`[Leave Accrual Cron] Execution error: ${err.message}`);
    }
}, 60 * 1000);
leaveAccrualTimer.unref();
// Boot-time leave accrual catch-up: ensure active eligible employees have their current month credit
setTimeout(async () => {
    try {
        const results = await LeaveAccrualService.runMonthlyAccrual({ source: 'catch_up' });
        const totalCredited = results.reduce((sum, r) => sum + r.creditedCount, 0);
        if (totalCredited > 0) {
            logger.info(`[Leave Accrual Boot] Caught up ${totalCredited} missing monthly leave accrual(s)`);
        }
    }
    catch (err) {
        logger.error(`[Leave Accrual Boot] Boot-time catch-up error: ${err.message}`);
    }
}, 35 * 1000).unref();
// Backup in-process timer for daily attendance report (Primary trigger is external hPanel cron cURL)
// Checks every minute in case Node server is running continuously without sleep
let lastDailyReportRunDate = '';
const dailyAttendanceReportTimer = setInterval(async () => {
    try {
        const nowIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        const hours = nowIST.getHours();
        const minutes = nowIST.getMinutes();
        const dateStr = nowIST.toISOString().split('T')[0];
        // Trigger at 10:30 AM IST (or between 10:30 and 10:35 AM IST once per calendar day)
        if (hours === 10 && minutes >= 30 && minutes <= 35 && lastDailyReportRunDate !== dateStr) {
            lastDailyReportRunDate = dateStr;
            logger.info(`[DailyAttendanceReport Timer] Triggering in-process backup daily attendance report for ${dateStr}...`);
            await DailyAttendanceReportService.triggerAllActiveSchedules('timer');
        }
    }
    catch (err) {
        logger.error(`[DailyAttendanceReport Timer] Execution error: ${err.message}`);
    }
}, 60 * 1000);
dailyAttendanceReportTimer.unref();
// Background reminder scanner:
// 1. Notifies assignees of tasks due within 24h (deduped per task/day).
// 2. Notifies panelists 1 hour before scheduled interview (deduped/idempotent).
// 3. Notifies panelists for feedback pending ~2 hours after interview (deduped/idempotent).
// Runs every 15 minutes; one initial pass 30 seconds after boot.
const runReminders = async () => {
    try {
        const taskCount = await NotificationService.runDeadlineReminders();
        if (taskCount > 0)
            logger.info(`[Reminder] Dispatched due-soon notifications for ${taskCount} task(s).`);
        const interviewReminders = await InterviewService.runInterviewReminders();
        if (interviewReminders.preReminders > 0 || interviewReminders.postReminders > 0) {
            logger.info(`[Interview Reminder] Dispatched ${interviewReminders.preReminders} 1h-pre reminders and ${interviewReminders.postReminders} feedback reminders.`);
        }
        const probationReminders = await EmployeeService.runProbationReminders();
        if (probationReminders.notified7d > 0 || probationReminders.notifiedDue > 0) {
            logger.info(`[Probation Reminder] Dispatched ${probationReminders.notified7d} 7-day reminders and ${probationReminders.notifiedDue} due-today reminders.`);
        }
        const leaveHk = await LeaveService.runLeaveHousekeeping();
        if (leaveHk.remindedCount > 0 || leaveHk.autoCancelledCount > 0 || leaveHk.flaggedCount > 0) {
            logger.info(`[Leave Housekeeping] Dispatched ${leaveHk.remindedCount} substitute reminders, auto-cancelled ${leaveHk.autoCancelledCount} expired requests, flagged ${leaveHk.flaggedCount} overdue requests.`);
        }
        const celebrationCount = await NotificationService.runDailyCelebrationNotifications();
        if (celebrationCount > 0) {
            logger.info(`[Celebration Reminder] Dispatched ${celebrationCount} birthday/anniversary celebration notification(s).`);
        }
    }
    catch (err) {
        logger.error(`[Reminder] Execution error: ${err.message}`);
    }
};
const reminderTimer = setInterval(runReminders, 15 * 60 * 1000);
reminderTimer.unref();
setTimeout(runReminders, 30 * 1000).unref();
// Graceful Shutdown
let isShuttingDown = false;
const gracefulShutdown = async (signal) => {
    if (isShuttingDown)
        return;
    isShuttingDown = true;
    logger.info(`${signal} received. Shutting down gracefully...`);
    // Fallback timeout to guarantee process termination
    setTimeout(() => {
        logger.warn('Forcefully terminating process after 5s shutdown timeout');
        process.exit(0);
    }, 5000).unref();
    // Clear background timers
    clearInterval(eodTimer);
    clearInterval(leaveAccrualTimer);
    clearInterval(dailyAttendanceReportTimer);
    // Close Socket.IO server if initialized
    const io = SocketService.getIO();
    if (io) {
        try {
            io.close();
        }
        catch (err) {
            logger.error('Error closing Socket.IO:', err);
        }
    }
    // Disconnect Prisma Client
    try {
        await prisma.$disconnect();
    }
    catch (err) {
        logger.error('Error disconnecting Prisma client:', err);
    }
    // Close HTTP server and exit
    server.close(() => {
        logger.info('HTTP server closed. Process terminated.');
        process.exit(0);
    });
};
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled Promise Rejection:', reason);
});
process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error);
    process.exit(1);
});
export default app;
