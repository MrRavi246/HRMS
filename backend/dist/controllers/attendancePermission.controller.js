import { prisma } from '../config/prisma.js';
import { AttendancePermissionService } from '../services/attendancePermission.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
export class AttendancePermissionController {
    /**
     * Helper to resolve employee ID from request
     */
    static async resolveEmployeeId(req) {
        const rawEmployeeQuery = req.query.employeeId?.trim();
        const companyId = req.user.companyId;
        if (rawEmployeeQuery) {
            const emp = await prisma.employee.findFirst({
                where: {
                    companyId,
                    OR: [
                        { id: rawEmployeeQuery },
                        { employeeCode: rawEmployeeQuery },
                        { id: `emp-cmk-${rawEmployeeQuery}` },
                        { userId: rawEmployeeQuery },
                    ],
                },
                select: { id: true },
            });
            if (emp)
                return emp.id;
        }
        if (req.user?.employee?.id) {
            return req.user.employee.id;
        }
        if (req.user?.id) {
            const emp = await prisma.employee.findFirst({
                where: { companyId, userId: req.user.id },
                select: { id: true },
            });
            if (emp)
                return emp.id;
        }
        return null;
    }
    /**
     * GET /attendance-permissions/my-balance
     * Retrieve employee's Early Going (2 allowed) and Late Coming (3 allowed) quota & pending hours
     */
    static async getMyBalance(req, res) {
        try {
            const companyId = req.user.companyId;
            const employeeId = await AttendancePermissionController.resolveEmployeeId(req);
            if (!employeeId) {
                return sendError(res, 'No employee record found for user', 400);
            }
            const year = req.query.year ? Number(req.query.year) : undefined;
            const month = req.query.month ? Number(req.query.month) : undefined;
            const balance = await AttendancePermissionService.getMyBalance(companyId, employeeId, year, month);
            return sendSuccess(res, balance, 'Permission balance and remaining hours retrieved');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to fetch permission balance', 500);
        }
    }
    /**
     * POST /attendance-permissions/apply
     * Apply for Early Going or Late Coming permission
     */
    static async apply(req, res) {
        try {
            const companyId = req.user.companyId;
            const employeeId = await AttendancePermissionController.resolveEmployeeId(req);
            if (!employeeId) {
                return sendError(res, 'No employee record found for user', 400);
            }
            const { type, date, durationMinutes, expectedTime, reason } = req.body;
            const permission = await AttendancePermissionService.applyPermission(companyId, employeeId, {
                type,
                date,
                durationMinutes: durationMinutes ? Number(durationMinutes) : 60,
                expectedTime,
                reason,
            });
            return sendSuccess(res, permission, `Successfully applied for ${type === 'early_going' ? 'Early Going' : 'Late Coming'} permission`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to apply for permission', 400);
        }
    }
    /**
     * GET /attendance-permissions
     * List permission requests (for admin, HR, managers or self)
     */
    static async list(req, res) {
        try {
            const companyId = req.user.companyId;
            const userRole = req.user?.role;
            const isElevated = userRole === 'super_admin' || userRole === 'hr_manager' || userRole === 'department_manager';
            const isTeamScope = req.query.scope === 'team' || req.query.subordinates === 'true';
            let employeeIdFilter = req.query.employeeId;
            let employeeIdsFilter;
            const myEmpId = await AttendancePermissionController.resolveEmployeeId(req);
            if (isTeamScope) {
                if (!myEmpId) {
                    return sendSuccess(res, [], 'No permission records found');
                }
                const cleanEmpId = myEmpId.replace(/^emp-cmk-|^emp-/, '');
                const mgrEmp = await prisma.employee.findFirst({
                    where: {
                        companyId,
                        OR: [
                            { id: myEmpId },
                            { employeeCode: myEmpId },
                            { id: `emp-cmk-${cleanEmpId}` },
                        ],
                    },
                    include: { user: { select: { name: true } } },
                });
                const orConditions = [
                    { reportingManagerId: myEmpId },
                    { reportingManagerId: cleanEmpId },
                    { reportingManagerId: `emp-cmk-${cleanEmpId}` },
                    { reportingManagerId: `emp-${cleanEmpId}` },
                ];
                if (mgrEmp?.employeeCode) {
                    orConditions.push({ reportingManagerId: mgrEmp.employeeCode });
                }
                if (mgrEmp?.user?.name) {
                    orConditions.push({ reportingManagerName: mgrEmp.user.name });
                    orConditions.push({ reportingManagerName: { contains: mgrEmp.user.name } });
                }
                if (req.user?.name && (!mgrEmp?.user?.name || req.user.name !== mgrEmp.user.name)) {
                    orConditions.push({ reportingManagerName: req.user.name });
                    orConditions.push({ reportingManagerName: { contains: req.user.name } });
                }
                if (req.user?.employee?.employeeCode && req.user.employee.employeeCode !== mgrEmp?.employeeCode) {
                    orConditions.push({ reportingManagerId: req.user.employee.employeeCode });
                }
                const directReports = await prisma.employee.findMany({
                    where: {
                        companyId,
                        status: { notIn: ['terminated', 'resigned'] },
                        OR: orConditions,
                    },
                    select: { id: true },
                });
                employeeIdsFilter = directReports.map((d) => d.id);
                if (employeeIdsFilter.length === 0) {
                    return sendSuccess(res, [], 'No direct report permissions found');
                }
            }
            else if (!isElevated) {
                if (!myEmpId) {
                    return sendSuccess(res, [], 'No permission records found');
                }
                employeeIdFilter = myEmpId;
            }
            const filters = {
                employeeId: employeeIdFilter,
                employeeIds: employeeIdsFilter,
                month: req.query.month ? Number(req.query.month) : undefined,
                year: req.query.year ? Number(req.query.year) : undefined,
                status: req.query.status,
                type: req.query.type,
            };
            const permissions = await AttendancePermissionService.listPermissions(companyId, filters);
            return sendSuccess(res, permissions, 'Attendance permissions retrieved');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to list permissions', 500);
        }
    }
    /**
     * PATCH /attendance-permissions/:id/status
     * Reviewer approval / rejection of permission request
     */
    static async updateStatus(req, res) {
        try {
            const companyId = req.user.companyId;
            const permissionId = req.params.id;
            const { status, action, rejectionReason, remarks } = req.body;
            if (!status || (status !== 'approved' && status !== 'rejected' && status !== 'pending_hr')) {
                return sendError(res, "Status must be 'approved', 'pending_hr', or 'rejected'", 400);
            }
            const actor = {
                userId: req.user.id,
                name: req.user.name,
                role: req.user.role,
                employeeId: req.user.employee?.id || null,
            };
            const updated = await AttendancePermissionService.updatePermissionStatus(companyId, permissionId, status, actor, rejectionReason, action, remarks);
            return sendSuccess(res, updated, `Permission request marked as ${updated.status}`);
        }
        catch (error) {
            const isForbidden = error.message?.includes('Access denied') ||
                error.message?.includes('NO_SELF_APPROVAL') ||
                error.message?.includes('FORBIDDEN');
            const isClientError = error.message?.includes('WAITING') ||
                error.message?.includes('REQUIRED');
            return sendError(res, error.message || 'Failed to update permission status', isForbidden ? 403 : isClientError ? 400 : 500);
        }
    }
    /**
     * DELETE /attendance-permissions/:id
     * Cancel pending permission request
     */
    static async delete(req, res) {
        try {
            const companyId = req.user.companyId;
            const permissionId = req.params.id;
            const userRole = req.user?.role;
            const isElevated = userRole === 'super_admin' || userRole === 'hr_manager';
            const employeeId = isElevated ? undefined : (await AttendancePermissionController.resolveEmployeeId(req)) || undefined;
            await AttendancePermissionService.deletePermission(companyId, permissionId, employeeId);
            return sendSuccess(res, null, 'Permission request cancelled successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to cancel permission request', 400);
        }
    }
}
