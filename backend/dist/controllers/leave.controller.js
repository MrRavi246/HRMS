import { prisma } from '../config/prisma.js';
import { SocketService } from '../services/socket.service.js';
import { NotificationService } from '../services/notification.service.js';
import { LeaveService } from '../services/leave.service.js';
import { BulkLeaveUploadService } from '../services/bulkLeaveUpload.service.js';
import { getAuthorizedEmployeeScope } from '../utils/teamScope.js';
import { sendSuccess, sendError, sendForbidden } from '../utils/response.js';
import { resolveEmployeeId } from '../utils/resolveEmployee.js';
export class LeaveController {
    static async getBalances(req, res) {
        try {
            const companyId = req.user.companyId;
            const target = req.query.employeeId || req.user.employee?.id || req.user.id;
            const employeeId = (await resolveEmployeeId(companyId, target)) || req.user.employee?.id || '';
            const balances = await LeaveService.getBalances(companyId, employeeId);
            return sendSuccess(res, balances, 'Leave balances retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch leave balances', 500, error.message);
        }
    }
    static async getRequests(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getAuthorizedEmployeeScope(req.user);
            const callerEmpId = scope.employeeId;
            let employeeIds = undefined;
            if (req.query.employeeId) {
                const resolved = (await resolveEmployeeId(companyId, req.query.employeeId)) || req.query.employeeId;
                if (!scope.isEmployeeAuthorized(resolved, { allowSelf: true })) {
                    return sendForbidden(res, 'Access denied: You are not authorized to view this employee leave requests.');
                }
                employeeIds = [resolved];
            }
            else if (scope.isCompanyWide) {
                // Super Admin and HR can view all company leave requests
                employeeIds = undefined;
            }
            else if (scope.isManager) {
                // Department Managers see direct reportees + themselves
                employeeIds = [...scope.teamEmployeeIds, ...(callerEmpId ? [callerEmpId] : [])];
            }
            else {
                // Regular employees: return own leaves
                employeeIds = callerEmpId ? [callerEmpId] : [];
            }
            const { status, search, startDate, endDate, page, limit, paginated } = req.query;
            const requests = await LeaveService.getRequests(companyId, employeeIds, {
                status,
                search,
                startDate,
                endDate,
                page,
                limit,
                paginated,
            });
            return sendSuccess(res, requests, 'Leave requests retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch leave requests', 500, error.message);
        }
    }
    static async validate(req, res) {
        try {
            const companyId = req.user.companyId;
            const target = req.body.employeeId || req.user.employee?.id || req.user.id;
            const employeeId = (await resolveEmployeeId(companyId, target)) || req.user.employee?.id || '';
            if (!employeeId) {
                return sendError(res, 'No employee record linked to account', 400);
            }
            const result = await LeaveService.validateLeave(companyId, employeeId, {
                type: req.body.type,
                startDate: req.body.startDate,
                endDate: req.body.endDate,
                session: req.body.session,
                reason: req.body.reason,
            });
            return sendSuccess(res, result, 'Leave validation completed');
        }
        catch (error) {
            return sendError(res, error.message || 'Validation failed', 400, error.message);
        }
    }
    static async apply(req, res) {
        try {
            const companyId = req.user.companyId;
            const target = req.body.employeeId || req.user.employee?.id || req.user.id;
            const employeeId = await resolveEmployeeId(companyId, target);
            if (!employeeId) {
                return sendError(res, 'No employee record linked to account', 400);
            }
            const leave = await LeaveService.applyLeave(companyId, employeeId, {
                type: req.body.type,
                startDate: req.body.startDate,
                endDate: req.body.endDate,
                days: req.body.days,
                session: req.body.session,
                reason: req.body.reason,
            });
            SocketService.emitLeaveStatusChange(companyId, employeeId, leave);
            NotificationService.notifyLeaveApplied(companyId, leave).catch(() => { });
            return sendSuccess(res, leave, 'Leave application submitted successfully', 201);
        }
        catch (error) {
            const isClientError = error.message?.includes('PROBATION_NO_LEAVE') ||
                error.message?.includes('MONTHLY_LEAVE_LIMIT_EXCEEDED') ||
                error.message?.includes('SANDWICH_LEAVE_NOT_ALLOWED') ||
                error.message?.includes('INSUFFICIENT_LEAVE_BALANCE') ||
                error.message?.includes('NO_WORKING_DAYS_IN_RANGE') ||
                error.message?.includes('OVERLAPPING_LEAVE');
            return sendError(res, error.message || 'Failed to submit leave request', isClientError ? 400 : 500, error.message);
        }
    }
    static async updateStatus(req, res) {
        try {
            const companyId = req.user.companyId;
            const approverId = req.user.id;
            const approverRole = req.user.role;
            const callerEmpId = req.user.employee?.id;
            const callerName = req.user.name;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status, action, rejectionReason } = req.body;
            const existing = await prisma.leaveRequest.findUnique({
                where: { id },
                include: {
                    employee: {
                        include: { user: true },
                    },
                },
            });
            if (!existing) {
                return sendError(res, 'Leave request not found', 404);
            }
            // Employee self-cancel: only the applicant can cancel their own pending request
            if (action === 'cancel' || status === 'cancelled') {
                const callerIsOwner = callerEmpId === existing.employeeId ||
                    (callerName && existing.employee.user?.name?.toLowerCase().trim() === callerName.toLowerCase().trim());
                if (!callerIsOwner && approverRole !== 'super_admin') {
                    return sendForbidden(res, 'Only the applicant or a super admin can cancel a leave request.');
                }
                if (existing.status !== 'pending_manager' && existing.status !== 'pending_hr' && existing.status !== 'pending') {
                    return sendError(res, `Cannot cancel a leave request that is already ${existing.status}.`, 400);
                }
                const updated = await LeaveService.updateStatus(companyId, id, 'cancelled', approverId, approverRole, 'Withdrawn by employee');
                SocketService.emitLeaveStatusChange(companyId, updated.employeeId || '', updated);
                NotificationService.notifyLeaveStatusChange(companyId, updated, 'cancelled', callerName || 'Applicant').catch(() => { });
                return sendSuccess(res, updated, 'Leave request cancelled successfully');
            }
            // A manager cannot approve their own leave request
            if (callerEmpId && existing.employeeId === callerEmpId) {
                return sendForbidden(res, 'You cannot approve your own leave request.');
            }
            // Check if caller is the employee's assigned direct reporting manager
            const isDirectReportingManager = Boolean((callerEmpId && existing.employee.reportingManagerId === callerEmpId) ||
                (callerName &&
                    existing.employee.reportingManagerName &&
                    (existing.employee.reportingManagerName.toLowerCase().trim() === callerName.toLowerCase().trim() ||
                        existing.employee.reportingManagerName.toLowerCase().includes(callerName.toLowerCase().trim()) ||
                        callerName.toLowerCase().includes(existing.employee.reportingManagerName.toLowerCase().trim()))));
            const isSuperAdmin = approverRole === 'super_admin';
            const isHR = approverRole === 'hr_manager';
            // Enforce the 2-stage workflow: Direct Reporting Manager first -> then HR
            if (existing.status === 'pending_manager' || existing.status === 'pending') {
                // Stage 1: Must be reviewed by Direct Reporting Manager (or Super Admin override)
                if (!isDirectReportingManager && !isSuperAdmin) {
                    if (isHR) {
                        return sendError(res, `This leave request must first be approved by the employee's Reporting Manager (${existing.employee.reportingManagerName || 'Reporting Manager'}) before HR can grant final authorization.`, 400);
                    }
                    return sendForbidden(res, 'Access denied: You are not authorized to approve this leave request. Only the direct reporting manager or super admin can approve stage 1.');
                }
                if (action === 'reject' || status === 'rejected') {
                    const updated = await LeaveService.updateStatus(companyId, id, 'rejected', approverId, approverRole, rejectionReason);
                    SocketService.emitLeaveStatusChange(companyId, updated.employeeId || '', updated);
                    NotificationService.notifyLeaveStatusChange(companyId, updated, 'rejected', callerName || 'Reporting Manager', rejectionReason).catch(() => { });
                    return sendSuccess(res, updated, 'Leave request rejected by reporting manager');
                }
                // Advance to Stage 2: pending_hr
                const updated = await LeaveService.updateStatus(companyId, id, 'pending_hr', approverId, approverRole);
                SocketService.emitLeaveStatusChange(companyId, updated.employeeId || '', updated);
                NotificationService.notifyLeaveStatusChange(companyId, updated, 'pending_hr', callerName || 'Reporting Manager').catch(() => { });
                return sendSuccess(res, updated, 'Leave request approved by reporting manager and forwarded to HR');
            }
            else if (existing.status === 'pending_hr') {
                // Stage 2: Requires HR Manager or Super Admin sign-off
                if (!isHR && !isSuperAdmin) {
                    return sendForbidden(res, 'Access denied: Stage 2 approval requires HR Manager or Super Admin sign-off.');
                }
                if (action === 'reject' || status === 'rejected') {
                    const updated = await LeaveService.updateStatus(companyId, id, 'rejected', approverId, approverRole, rejectionReason);
                    SocketService.emitLeaveStatusChange(companyId, updated.employeeId || '', updated);
                    NotificationService.notifyLeaveStatusChange(companyId, updated, 'rejected', callerName || 'HR Manager', rejectionReason).catch(() => { });
                    return sendSuccess(res, updated, 'Leave request rejected by HR');
                }
                // Stage 2 final approval
                const updated = await LeaveService.updateStatus(companyId, id, 'approved', approverId, approverRole);
                SocketService.emitLeaveStatusChange(companyId, updated.employeeId || '', updated);
                NotificationService.notifyLeaveStatusChange(companyId, updated, 'approved', callerName || 'HR Manager').catch(() => { });
                return sendSuccess(res, updated, 'Leave request authorized and finalized by HR');
            }
            else {
                // Already finalized
                if (isSuperAdmin) {
                    const targetStatus = action === 'manager_approve' ? 'pending_hr' : action === 'hr_approve' ? 'approved' : status;
                    const updated = await LeaveService.updateStatus(companyId, id, targetStatus, approverId, approverRole, rejectionReason);
                    SocketService.emitLeaveStatusChange(companyId, updated.employeeId || '', updated);
                    NotificationService.notifyLeaveStatusChange(companyId, updated, targetStatus, callerName || 'Super Admin', rejectionReason).catch(() => { });
                    return sendSuccess(res, updated, `Leave request marked as ${targetStatus}`);
                }
                return sendError(res, `Leave request is already in '${existing.status}' status.`, 400);
            }
        }
        catch (error) {
            return sendError(res, 'Failed to update leave status', 500, error.message);
        }
    }
    static async downloadTemplate(req, res) {
        try {
            const companyId = req.user.companyId;
            const buffer = await BulkLeaveUploadService.generateTemplate(companyId);
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', 'attachment; filename="Leave_Balance_Upload_Template.xlsx"');
            return res.send(buffer);
        }
        catch (error) {
            return sendError(res, 'Failed to generate template', 500, error.message);
        }
    }
    static async scanBulkUpload(req, res) {
        try {
            const companyId = req.user.companyId;
            const uploadedById = req.user.id;
            const file = req.file;
            if (!file || !file.buffer) {
                return sendError(res, 'Please provide an Excel (.xlsx, .xls) or CSV file to upload', 400);
            }
            const mode = req.body.mode || 'set_balance';
            const defaultReason = req.body.reason;
            const scanResult = await BulkLeaveUploadService.scanFile({
                companyId,
                fileBuffer: file.buffer,
                fileName: file.originalname || 'leave_upload.xlsx',
                mode,
                uploadedById,
                defaultReason,
            });
            return sendSuccess(res, scanResult, 'File scanned and validated successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to scan uploaded file', 400, error.message);
        }
    }
    static async applyBulkUpload(req, res) {
        try {
            const companyId = req.user.companyId;
            const appliedById = req.user.id;
            const { token } = req.body;
            if (!token) {
                return sendError(res, 'Staging token is required to apply changes', 400);
            }
            const result = await BulkLeaveUploadService.applyUpload({
                companyId,
                token,
                appliedById,
            });
            return sendSuccess(res, result, `Successfully applied balance updates for ${result.appliedCount} employee(s)`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to apply bulk leave upload', 400, error.message);
        }
    }
    static async adjustSingle(req, res) {
        try {
            const companyId = req.user.companyId;
            const createdById = req.user.id;
            const { employeeId, mode, newAllocated, newUsed, newRemaining, delta, reason } = req.body;
            if (!employeeId) {
                return sendError(res, 'employeeId is required', 400);
            }
            if (!reason || String(reason).trim().length < 3) {
                return sendError(res, 'A mandatory reason (at least 3 characters) is required', 400);
            }
            const adjustment = await BulkLeaveUploadService.adjustSingleEmployee({
                companyId,
                employeeId,
                mode: mode || 'set_balance',
                newAllocated: newAllocated !== undefined ? Number(newAllocated) : undefined,
                newUsed: newUsed !== undefined ? Number(newUsed) : undefined,
                newRemaining: newRemaining !== undefined ? Number(newRemaining) : undefined,
                delta: delta !== undefined ? Number(delta) : undefined,
                reason: String(reason).trim(),
                createdById,
            });
            return sendSuccess(res, adjustment, 'Leave balance adjusted successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to adjust leave balance', 400, error.message);
        }
    }
    static async getAdjustments(req, res) {
        try {
            const companyId = req.user.companyId;
            const employeeId = req.query.employeeId;
            const type = req.query.type;
            const adjustments = await BulkLeaveUploadService.getAdjustments(companyId, {
                employeeId,
                type,
            });
            return sendSuccess(res, adjustments, 'Leave adjustments retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch leave adjustments', 500, error.message);
        }
    }
}
