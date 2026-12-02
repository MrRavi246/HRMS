import { SocketService } from '../services/socket.service.js';
import { NotificationService } from '../services/notification.service.js';
import { prisma } from '../config/prisma.js';
import { AttendanceService } from '../services/attendance.service.js';
import { BiometricIngestionService } from '../services/biometric/BiometricIngestionService.js';
import { sendSuccess, sendError, sendForbidden } from '../utils/response.js';
import { resolveEmployeeId } from '../utils/resolveEmployee.js';
import { AuditService } from '../services/audit.service.js';
import { canUseMobilePunch } from '../utils/punchPermission.js';
import { getAuthorizedEmployeeScope } from '../utils/teamScope.js';
export class AttendanceController {
    static async index(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getAuthorizedEmployeeScope(req.user);
            let targetEmp = req.query.employeeId;
            // Handle 'me' / 'self' or default to personal employee records for employee role
            if (targetEmp === 'me' || targetEmp === 'self') {
                targetEmp = scope.employeeId || req.user.id;
            }
            else if (!targetEmp && (scope.isEmployee || req.headers['x-active-role'] === 'employee')) {
                targetEmp = scope.employeeId || req.user.id;
            }
            const employeeId = targetEmp ? ((await resolveEmployeeId(companyId, targetEmp)) || targetEmp) : undefined;
            // Enforce authorization for specific employeeId
            if (employeeId && !scope.isEmployeeAuthorized(employeeId, { allowSelf: true })) {
                return sendForbidden(res, 'Access denied: You are not authorized to view this employee attendance records');
            }
            const startDate = req.query.startDate;
            const endDate = req.query.endDate;
            const month = req.query.month;
            const year = req.query.year ? Number(req.query.year) : undefined;
            const department = req.query.department;
            const status = req.query.status;
            const search = req.query.search;
            const take = req.query.take ? Number(req.query.take) : undefined;
            const page = req.query.page ? Number(req.query.page) : undefined;
            const limit = req.query.limit ? Number(req.query.limit) : undefined;
            const paginated = req.query.paginated === 'true' || Boolean(req.query.page);
            const source = req.query.source;
            const regularizationStatus = req.query.regularizationStatus;
            const records = await AttendanceService.getAttendanceLogs(companyId, employeeId, {
                startDate,
                endDate,
                month,
                year,
                department,
                status,
                search,
                take,
                page,
                limit,
                paginated,
                source,
                regularizationStatus,
            }, scope);
            return sendSuccess(res, records, 'Attendance records retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch attendance records', 500, error.message);
        }
    }
    static async getMonthlySummary(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getAuthorizedEmployeeScope(req.user);
            let targetEmp = req.query.employeeId;
            if (targetEmp === 'me' || targetEmp === 'self' || (!targetEmp && (scope.isEmployee || req.headers['x-active-role'] === 'employee'))) {
                targetEmp = scope.employeeId || req.user.id;
            }
            const employeeId = targetEmp ? ((await resolveEmployeeId(companyId, targetEmp)) || targetEmp) : undefined;
            if (employeeId && !scope.isEmployeeAuthorized(employeeId, { allowSelf: true })) {
                return sendForbidden(res, 'Access denied: You are not authorized to view this employee monthly summary');
            }
            const month = req.query.month;
            const year = req.query.year ? Number(req.query.year) : undefined;
            const department = req.query.department;
            const search = req.query.search;
            const summary = await AttendanceService.getMonthlySummary(companyId, {
                month,
                year,
                department,
                employeeId,
                search,
            }, scope);
            return sendSuccess(res, summary, 'Monthly attendance and leave summary retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch monthly attendance summary', 500, error.message);
        }
    }
    static async punch(req, res) {
        try {
            const companyId = req.user.companyId;
            const targetEmpId = req.body.employeeId?.trim();
            let callerEmployeeId = req.user.employee?.id || null;
            if (!callerEmployeeId && req.user?.id) {
                const callerEmp = await prisma.employee.findFirst({
                    where: { companyId, userId: req.user.id },
                    select: { id: true },
                });
                if (callerEmp)
                    callerEmployeeId = callerEmp.id;
            }
            let employeeId = null;
            let isProxyPunch = false;
            let proxyTargetEmp = null;
            if (targetEmpId) {
                const emp = await prisma.employee.findFirst({
                    where: {
                        companyId,
                        OR: [
                            { id: targetEmpId },
                            { employeeCode: targetEmpId },
                            { id: `emp-cmk-${targetEmpId}` },
                            { userId: targetEmpId },
                            { user: { email: targetEmpId } },
                            { user: { name: targetEmpId } },
                        ],
                    },
                    select: { id: true, employeeCode: true },
                });
                if (emp) {
                    if (callerEmployeeId && emp.id !== callerEmployeeId) {
                        const callerRole = req.user?.role;
                        if (callerRole !== 'super_admin' && callerRole !== 'hr_manager') {
                            return sendForbidden(res, 'You are not authorized to punch on behalf of another employee.');
                        }
                        isProxyPunch = true;
                        proxyTargetEmp = emp;
                    }
                    employeeId = emp.id;
                }
            }
            if (!employeeId) {
                employeeId = callerEmployeeId;
            }
            if (!employeeId) {
                return sendError(res, 'No associated employee record found for user', 400);
            }
            // Verify punch permission (allowMobilePunch) if self-punch
            const isKiosk = req.body.source === 'kiosk' ||
                req.headers['x-app-source'] === 'face-kiosk' ||
                Boolean(req.headers['x-kiosk-device-id']);
            const isMobile = !isKiosk &&
                (req.body.source === 'mobile' ||
                    req.body.isMobile === true ||
                    req.headers['x-client-platform'] === 'mobile' ||
                    String(req.headers['user-agent'] || '').toLowerCase().includes('cmk') ||
                    String(req.headers['user-agent'] || '').toLowerCase().includes('expo') ||
                    String(req.headers['x-app-source'] || '').toLowerCase() === 'cmk');
            if (!isKiosk && !isProxyPunch) {
                const empCheck = await prisma.employee.findUnique({
                    where: { id: employeeId },
                    select: {
                        id: true,
                        status: true,
                        allowMobilePunch: true,
                        lifecycleEvents: true,
                        user: { select: { id: true, role: { select: { name: true } } } },
                    },
                });
                if (!empCheck || !canUseMobilePunch(empCheck.user ? { id: empCheck.user.id, role: empCheck.user.role?.name } : null, empCheck)) {
                    return res.status(403).json({
                        success: false,
                        code: 'MOBILE_PUNCH_NOT_ALLOWED',
                        message: 'Punch is not enabled for your account. Mobile app permission is required. Contact HR.',
                        error: 'Punch is not enabled for your account. Mobile app permission is required. Contact HR.',
                        data: null,
                    });
                }
            }
            let type = 'in';
            if (req.body.type || req.body.punchType) {
                const typeRaw = req.body.type || req.body.punchType;
                type = String(typeRaw).replace('punch_', '').toLowerCase();
            }
            else {
                const todayRec = await prisma.attendance.findUnique({
                    where: { employeeId_date: { employeeId, date: AttendanceService.getISTDate() } },
                    select: { punchIn: true, punchOut: true },
                });
                if (todayRec?.punchIn && !todayRec?.punchOut) {
                    type = 'out';
                }
            }
            let location = req.body.location;
            if (isMobile && location && !location.includes('Mobile App')) {
                location = `${location} (Mobile App)`;
            }
            else if (isMobile && !location) {
                location = 'CMK Mobile App';
            }
            else if (isKiosk && !location) {
                location = 'Office Kiosk Terminal';
            }
            else if (!location) {
                location = 'Web Dashboard';
            }
            const record = await AttendanceService.punch(companyId, employeeId, type, location);
            SocketService.emitPunch(companyId, record);
            AttendanceService.broadcastStatsUpdate(companyId);
            if (isProxyPunch) {
                AuditService.record({
                    companyId,
                    actor: { id: req.user.id, role: req.user?.role },
                    event: 'PROXY_PUNCH',
                    category: 'attendance',
                    action: 'create',
                    targetType: 'attendance',
                    targetId: employeeId,
                    summary: `${req.user?.role} proxy punch (${type}) for employee ${proxyTargetEmp?.employeeCode || employeeId}`,
                    metadata: { targetEmpId, employeeId, punchType: type, location },
                    result: 'success',
                    source: 'ui',
                }).catch((err) => console.warn('[AttendanceController] Failed to record proxy punch audit:', err.message));
            }
            // Dispatch punch notification to employee (and to HR/Admin if company setting enabled)
            try {
                const rawDate = type === 'in' ? record.punchIn : record.punchOut;
                const timeStr = rawDate
                    ? new Date(rawDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
                    : new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
                const shiftName = record.shift || 'General Shift (9h)';
                NotificationService.notifyPunch(companyId, record, type, timeStr, shiftName).catch((err) => {
                    console.warn('[AttendanceController] Failed to dispatch punch notification:', err.message);
                });
            }
            catch (notifErr) {
                console.warn('[AttendanceController] Notice creating punch notification:', notifErr.message);
            }
            return sendSuccess(res, record, `Successfully clocked ${type.toUpperCase()}`);
        }
        catch (error) {
            return sendError(res, 'Clock in/out failed', 500, error.message);
        }
    }
    static async regularize(req, res) {
        try {
            const companyId = req.user.companyId;
            let employeeId = req.user.employee?.id;
            if (!employeeId && req.user?.id) {
                employeeId = (await resolveEmployeeId(companyId, req.user.id)) || undefined;
            }
            // If manager or admin is regularizing for an employee
            if (req.body.employeeId && req.user.role !== 'employee') {
                const resolved = await resolveEmployeeId(companyId, req.body.employeeId);
                if (resolved)
                    employeeId = resolved;
            }
            if (!employeeId) {
                return sendError(res, 'No associated employee record found for user', 400);
            }
            const record = await AttendanceService.regularize(companyId, employeeId, req.body);
            return sendSuccess(res, record, 'Attendance regularization submitted for manager approval');
        }
        catch (error) {
            return sendError(res, 'Regularization request failed', 500, error.message);
        }
    }
    static async updateRegularization(req, res) {
        try {
            const companyId = req.user.companyId;
            const actorUserId = req.user.id;
            const recordId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status } = req.body;
            const scope = await getAuthorizedEmployeeScope(req.user);
            const record = await prisma.attendance.findUnique({
                where: { id: recordId },
                select: { id: true, employeeId: true, companyId: true },
            });
            if (!record || record.companyId !== companyId) {
                return sendError(res, 'Attendance record not found', 404);
            }
            if (scope.isManager && !scope.isCompanyWide) {
                if (record.employeeId === scope.employeeId) {
                    return sendForbidden(res, 'You cannot approve your own attendance regularization request.');
                }
                if (!scope.isEmployeeAuthorized(record.employeeId, { allowSelf: false })) {
                    return sendForbidden(res, 'Access denied: You can only approve regularizations for your direct reports.');
                }
            }
            else if (!scope.isCompanyWide) {
                return sendForbidden(res, 'Access denied: You are not authorized to update regularization status.');
            }
            const updated = await AttendanceService.updateRegularizationStatus(companyId, recordId, status, actorUserId);
            try {
                SocketService.emitToCompany(companyId, 'attendance_regularization_updated', updated);
                SocketService.emitToCompany(companyId, 'attendance_updated', updated);
                AttendanceService.broadcastStatsUpdate(companyId);
            }
            catch (_) { }
            return sendSuccess(res, updated, `Regularization marked as ${status}`);
        }
        catch (error) {
            return sendError(res, 'Failed to update regularization status', 500, error.message);
        }
    }
    static async modifyAttendance(req, res) {
        try {
            const companyId = req.user.companyId;
            const actorUserId = req.user.id;
            const { attendanceId, employeeId, date, status, punchIn, punchOut, workingHours, remarks, location, leaveType } = req.body;
            const scope = await getAuthorizedEmployeeScope(req.user);
            if (!remarks || typeof remarks !== 'string' || !remarks.trim()) {
                return sendError(res, 'Remarks field is mandatory for attendance modification', 400);
            }
            if (!date) {
                return sendError(res, 'Date is required to modify attendance', 400);
            }
            if (!status) {
                return sendError(res, 'Attendance status is required', 400);
            }
            if (!employeeId && !attendanceId) {
                return sendError(res, 'Employee ID or Attendance ID is required', 400);
            }
            let targetEmpId = employeeId;
            if (!targetEmpId && attendanceId) {
                const att = await prisma.attendance.findUnique({
                    where: { id: attendanceId },
                    select: { employeeId: true },
                });
                if (att)
                    targetEmpId = att.employeeId;
            }
            if (targetEmpId) {
                targetEmpId = (await resolveEmployeeId(companyId, targetEmpId)) || targetEmpId;
            }
            if (scope.isManager && !scope.isCompanyWide) {
                if (targetEmpId === scope.employeeId) {
                    return sendForbidden(res, 'You cannot modify your own attendance record.');
                }
                if (!targetEmpId || !scope.isEmployeeAuthorized(targetEmpId, { allowSelf: false })) {
                    return sendForbidden(res, 'Access denied: You can only modify attendance for your direct reporting team members.');
                }
            }
            else if (!scope.isCompanyWide) {
                return sendForbidden(res, 'Access denied: Only managers and HR can modify attendance records.');
            }
            const updated = await AttendanceService.modifyAttendance(companyId, actorUserId, {
                attendanceId,
                employeeId: targetEmpId || employeeId,
                date,
                status,
                punchIn,
                punchOut,
                workingHours,
                remarks: remarks.trim(),
                location,
                leaveType,
            });
            AttendanceService.broadcastStatsUpdate(companyId);
            try {
                SocketService.emitToCompany(companyId, 'attendance:updated', updated);
                SocketService.emitToCompany(companyId, 'attendance:modified', updated);
            }
            catch (_) { }
            return sendSuccess(res, updated, 'Attendance record modified and audit trail updated successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to modify attendance record', 400, error.message);
        }
    }
    static async modifyAttendanceBatch(req, res) {
        try {
            const companyId = req.user.companyId;
            const actorUserId = req.user.id;
            const { employeeId, dates, status, punchIn, punchOut, workingHours, remarks, location, leaveType } = req.body;
            const scope = await getAuthorizedEmployeeScope(req.user);
            if (!remarks || typeof remarks !== 'string' || !remarks.trim()) {
                return sendError(res, 'Remarks field is mandatory for attendance modification', 400);
            }
            if (!Array.isArray(dates) || dates.length === 0) {
                return sendError(res, 'At least one date is required for batch attendance modification', 400);
            }
            if (!status) {
                return sendError(res, 'Attendance status is required', 400);
            }
            if (!employeeId) {
                return sendError(res, 'Employee ID is required', 400);
            }
            const targetEmpId = (await resolveEmployeeId(companyId, employeeId)) || employeeId;
            if (scope.isManager && !scope.isCompanyWide) {
                if (targetEmpId === scope.employeeId) {
                    return sendForbidden(res, 'You cannot modify your own attendance record.');
                }
                if (!targetEmpId || !scope.isEmployeeAuthorized(targetEmpId, { allowSelf: false })) {
                    return sendForbidden(res, 'Access denied: You can only modify attendance for your direct reporting team members.');
                }
            }
            else if (!scope.isCompanyWide) {
                return sendForbidden(res, 'Access denied: Only managers and HR can modify attendance records.');
            }
            const updatedList = await AttendanceService.modifyAttendanceBatch(companyId, actorUserId, {
                employeeId: targetEmpId,
                dates,
                status,
                punchIn,
                punchOut,
                workingHours,
                remarks: remarks.trim(),
                location,
                leaveType,
            });
            AttendanceService.broadcastStatsUpdate(companyId);
            try {
                for (const updated of updatedList) {
                    SocketService.emitToCompany(companyId, 'attendance:updated', updated);
                    SocketService.emitToCompany(companyId, 'attendance:modified', updated);
                }
            }
            catch (_) { }
            return sendSuccess(res, updatedList, `Modified ${updatedList.length} attendance record(s) successfully`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to modify attendance records', 400, error.message);
        }
    }
    static async getToday(req, res) {
        try {
            const companyId = req.user.companyId;
            const targetEmpId = req.query.employeeId?.trim();
            let employeeId = null;
            if (targetEmpId) {
                const emp = await prisma.employee.findFirst({
                    where: {
                        companyId,
                        OR: [
                            { id: targetEmpId },
                            { employeeCode: targetEmpId },
                            { id: `emp-cmk-${targetEmpId}` },
                            { userId: targetEmpId },
                            { user: { email: targetEmpId } },
                            { user: { name: targetEmpId } },
                        ],
                    },
                    select: { id: true },
                });
                if (emp)
                    employeeId = emp.id;
            }
            if (!employeeId) {
                employeeId = req.user.employee?.id || null;
            }
            if (!employeeId && req.user?.id) {
                const emp = await prisma.employee.findFirst({
                    where: { companyId, userId: req.user.id },
                    select: { id: true },
                });
                if (emp)
                    employeeId = emp.id;
            }
            if (!employeeId) {
                return sendSuccess(res, {
                    isCheckedIn: false,
                    punchIn: null,
                    punchOut: null,
                    status: 'not_punched',
                    allowMobilePunch: false,
                    canMobilePunch: false,
                });
            }
            const status = await AttendanceService.getTodayStatus(companyId, employeeId);
            return sendSuccess(res, status, "Today's attendance status retrieved");
        }
        catch (error) {
            return sendError(res, 'Failed to fetch today status', 500, error.message);
        }
    }
    static async getStats(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getAuthorizedEmployeeScope(req.user);
            const stats = await AttendanceService.getStats(companyId, undefined, scope);
            return sendSuccess(res, stats, 'Attendance statistics retrieved');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch attendance stats', 500, error.message);
        }
    }
    static async getMyStats(req, res) {
        try {
            const companyId = req.user.companyId;
            const rawEmployeeQuery = req.query.employeeId?.trim();
            let employeeRecord = null;
            if (rawEmployeeQuery) {
                employeeRecord = await prisma.employee.findFirst({
                    where: {
                        companyId,
                        OR: [
                            { id: rawEmployeeQuery },
                            { employeeCode: rawEmployeeQuery },
                            { id: `emp-cmk-${rawEmployeeQuery}` },
                            { userId: rawEmployeeQuery },
                            { user: { email: rawEmployeeQuery } },
                            { user: { name: rawEmployeeQuery } },
                        ],
                    },
                    select: { id: true },
                });
            }
            if (!employeeRecord && req.user?.employee?.id) {
                employeeRecord = await prisma.employee.findFirst({
                    where: { companyId, id: req.user.employee.id },
                    select: { id: true },
                });
            }
            if (!employeeRecord && req.user?.id) {
                employeeRecord = await prisma.employee.findFirst({
                    where: {
                        companyId,
                        OR: [
                            { userId: req.user.id },
                            { user: { id: req.user.id } },
                            { user: { email: req.user.email } },
                        ],
                    },
                    select: { id: true },
                });
            }
            if (!employeeRecord) {
                employeeRecord = await prisma.employee.findFirst({
                    where: { companyId },
                    select: { id: true },
                });
            }
            const employeeId = employeeRecord?.id;
            if (!employeeId) {
                return sendSuccess(res, {
                    daysPresent: 0,
                    lateDays: 0,
                    offDays: 0,
                    absentDays: 0,
                    workingHoursThisMonth: 0,
                    pendingRegularizations: 0,
                    salary: null,
                }, 'Personal attendance statistics retrieved');
            }
            const month = req.query.month !== undefined ? Number(req.query.month) : undefined;
            const year = req.query.year !== undefined ? Number(req.query.year) : undefined;
            const stats = await AttendanceService.getMyStats(companyId, employeeId, year, month);
            return sendSuccess(res, stats, 'Personal attendance statistics retrieved');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch personal attendance stats', 500, error.message);
        }
    }
    static async biometricSync(req, res) {
        try {
            const companyId = req.user.companyId;
            const logs = Array.isArray(req.body.logs) ? req.body.logs : (Array.isArray(req.body) ? req.body : []);
            if (logs.length === 0) {
                return sendError(res, 'No biometric punch logs provided', 400);
            }
            const result = await BiometricIngestionService.ingestLogs(companyId, logs);
            return sendSuccess(res, result, `Biometric ingestion complete: ${result.successfullyIngested} punches recorded`);
        }
        catch (error) {
            return sendError(res, 'Biometric synchronization failed', 500, error.message);
        }
    }
    static async biometricWebhook(req, res) {
        try {
            const companyId = req.user?.companyId || req.headers['x-company-id'] || 'default-company';
            const logs = Array.isArray(req.body.logs) ? req.body.logs : (Array.isArray(req.body) ? req.body : [req.body]);
            const result = await BiometricIngestionService.ingestLogs(companyId, logs);
            return sendSuccess(res, result, 'Webhook biometric logs ingested successfully');
        }
        catch (error) {
            return sendError(res, 'Biometric webhook processing failed', 500, error.message);
        }
    }
    static async autoCloseDay(req, res) {
        try {
            const companyId = req.user.companyId;
            const targetDateStr = req.body?.date;
            const targetDate = targetDateStr ? new Date(targetDateStr) : undefined;
            const result = await AttendanceService.autoCloseDay(companyId, targetDate);
            return sendSuccess(res, result, 'End-of-day attendance processing completed successfully');
        }
        catch (error) {
            return sendError(res, 'EOD attendance processing failed', 500, error.message);
        }
    }
    /**
     * GET /api/v1/attendance/missed-punch-outs
     * HR / Department Manager: list all unresolved missed punch-outs.
     * Department managers automatically scoped to their own department.
     */
    static async getMissedPunchOuts(req, res) {
        try {
            const companyId = req.user.companyId;
            const role = req.user.role;
            const startDate = req.query.startDate;
            const endDate = req.query.endDate;
            const department = req.query.department;
            const targetEmpId = req.query.employeeId;
            let employeeId;
            if (targetEmpId) {
                const emp = await prisma.employee.findFirst({
                    where: {
                        companyId,
                        OR: [
                            { id: targetEmpId },
                            { employeeCode: targetEmpId },
                        ],
                    },
                    select: { id: true },
                });
                employeeId = emp?.id;
            }
            // Department managers are scoped to their own department automatically
            let departmentManagerDept;
            if (role === 'department_manager' && req.user.employee?.id) {
                const mgr = await prisma.employee.findUnique({
                    where: { id: req.user.employee.id },
                    select: { department: true },
                });
                departmentManagerDept = mgr?.department || undefined;
            }
            const records = await AttendanceService.getMissedPunchOuts(companyId, {
                startDate,
                endDate,
                department,
                employeeId,
                departmentManagerDept,
            });
            return sendSuccess(res, records, `${records.length} unresolved missed punch-out(s) found`);
        }
        catch (error) {
            return sendError(res, 'Failed to fetch missed punch-outs', 500, error.message);
        }
    }
}
