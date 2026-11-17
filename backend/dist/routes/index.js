import { Router } from 'express';
import authRoutes from './auth.routes.js';
import employeeRoutes from './employee.routes.js';
import adminRoutes from './admin.routes.js';
import attendanceRoutes from './attendance.routes.js';
import leaveRoutes from './leave.routes.js';
import payrollRoutes from './payroll.routes.js';
import loanRoutes from './loan.routes.js';
import expenseRoutes from './expense.routes.js';
import assetRoutes from './asset.routes.js';
import taskRoutes from './task.routes.js';
import projectRoutes from './project.routes.js';
import recruitmentRoutes from './recruitment.routes.js';
import letterRoutes from './letter.routes.js';
import fs from 'fs';
import { prisma } from '../config/prisma.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
const router = Router();
// API Root Info
router.get('/', (req, res) => {
    return res.status(200).json({
        status: 'healthy',
        service: 'CMK HRMS Enterprise REST API',
        version: 'v1',
        health: '/api/v1/health',
    });
});
// Enterprise Production Health Check with Live DB Ping
router.get('/health', async (req, res) => {
    const startTime = Date.now();
    try {
        await prisma.$queryRaw `SELECT 1`;
        const dbLatencyMs = Date.now() - startTime;
        return res.status(200).json({
            status: 'healthy',
            database: 'connected',
            dbLatencyMs,
            timestamp: new Date().toISOString(),
            service: 'CMK HRMS Enterprise REST API (Node.js + Express + Prisma)',
            environment: process.env.NODE_ENV || 'development',
        });
    }
    catch (dbError) {
        return res.status(503).json({
            status: 'unhealthy',
            database: 'disconnected',
            error: dbError.message,
            timestamp: new Date().toISOString(),
            service: 'CMK HRMS Enterprise REST API',
        });
    }
});
// Native thread diagnostics endpoint (protected by admin auth)
router.get('/health/threads', authenticate, authorize(['super_admin', 'admin', 'hr_manager']), (req, res) => {
    let threads = null;
    let uptime = null;
    let rss = null;
    try {
        if (process.platform === 'linux' && fs.existsSync('/proc/self/status')) {
            const statusContent = fs.readFileSync('/proc/self/status', 'utf8');
            const match = statusContent.match(/^Threads:\s*(\d+.*)/m);
            threads = match ? match[0].trim() : null;
            uptime = process.uptime();
            rss = process.memoryUsage().rss;
        }
    }
    catch {
        threads = null;
        uptime = null;
        rss = null;
    }
    return res.status(200).json({
        threads,
        uptime,
        rss,
    });
});
import documentRoutes from './document.routes.js';
import exportRoutes from './export.routes.js';
import workingSiteRoutes from './workingSite.routes.js';
import preferenceRoutes from './preference.routes.js';
import notificationRoutes from './notification.routes.js';
import shiftRoutes from './shift.routes.js';
import appReleaseRoutes from './appRelease.routes.js';
import appVersionRoutes from './appVersion.routes.js';
import employeeMasterRoutes from './employeeMaster.routes.js';
import holidayRoutes from './holiday.routes.js';
import darRoutes from './dar.routes.js';
import eventRoutes from './event.routes.js';
import personalTodoRoutes from './personalTodo.routes.js';
import documentTypeRoutes from './documentType.routes.js';
import meDocumentRoutes from './meDocument.routes.js';
import integrationRoutes from './integration.routes.js';
import faceRoutes from './face.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import ctcRoutes from './ctc.routes.js';
import reportsRoutes from './reports.routes.js';
import bonusRoutes from './bonus.routes.js';
import attendancePermissionRoutes from './attendancePermission.routes.js';
import auditLogRoutes from './auditLog.routes.js';
import fingerprintRoutes from './fingerprint.routes.js';
import cronRoutes from './cron.routes.js';
import reportScheduleRoutes from './reportSchedule.routes.js';
router.use('/internal/cron', cronRoutes);
router.use('/admin/report-schedules', reportScheduleRoutes);
router.use('/auth', authRoutes);
router.use('/employees', employeeRoutes);
router.use('/employee-masters', employeeMasterRoutes);
router.use('/admin', adminRoutes);
router.use('/audit-logs', auditLogRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/attendance-permissions', attendancePermissionRoutes);
router.use('/face', faceRoutes);
router.use('/fingerprint', fingerprintRoutes);
router.use('/integrations', integrationRoutes);
router.use('/leaves', leaveRoutes);
router.use('/holidays', holidayRoutes);
router.use('/payroll', payrollRoutes);
router.use('/payroll/bonus', bonusRoutes);
router.use('/bonus', bonusRoutes);
router.use('/ctc', ctcRoutes);
router.use('/reports', reportsRoutes);
router.use('/loans', loanRoutes);
router.use('/expenses', expenseRoutes);
router.use('/assets', assetRoutes);
router.use('/tasks', taskRoutes);
router.use('/projects', projectRoutes);
router.use('/recruitment', recruitmentRoutes);
router.use('/documents', documentRoutes);
router.use('/document-types', documentTypeRoutes);
router.use('/me/documents', meDocumentRoutes);
router.use('/export', exportRoutes);
router.use('/working-sites', workingSiteRoutes);
router.use('/preferences', preferenceRoutes);
router.use('/shifts', shiftRoutes);
router.use('/notifications', notificationRoutes);
router.use('/app-release', appReleaseRoutes);
router.use('/app', appVersionRoutes);
router.use('/dar', darRoutes);
router.use('/events', eventRoutes);
router.use('/personal-todos', personalTodoRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/letters', letterRoutes);
export default router;
