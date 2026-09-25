import { SocketService } from '../services/socket.service.js';
import { NotificationService } from '../services/notification.service.js';
import { LeaveService } from '../services/leave.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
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
            const isManager = ['super_admin', 'hr_manager', 'department_manager'].includes(req.user.role);
            const target = req.query.employeeId || (isManager ? undefined : req.user.employee?.id || req.user.id);
            const employeeId = target ? ((await resolveEmployeeId(companyId, target)) || target) : undefined;
            const requests = await LeaveService.getRequests(companyId, employeeId, isManager && !req.query.employeeId);
            return sendSuccess(res, requests, 'Leave requests retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch leave requests', 500, error.message);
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
            const leave = await LeaveService.applyLeave(companyId, employeeId, req.body);
            return sendSuccess(res, leave, 'Leave application submitted successfully', 201);
        }
        catch (error) {
            return sendError(res, 'Failed to submit leave request', 500, error.message);
        }
    }
    static async updateStatus(req, res) {
        try {
            const companyId = req.user.companyId;
            const approverId = req.user.id;
            const approverRole = req.user.role;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status, action, rejectionReason } = req.body;
            // Map action or status
            const targetStatus = action === 'manager_approve' ? 'pending_hr' : action === 'hr_approve' ? 'approved' : status;
            const updated = await LeaveService.updateStatus(companyId, id, targetStatus, approverId, approverRole, rejectionReason);
            SocketService.emitLeaveStatusChange(companyId, updated.employeeId || '', updated);
            NotificationService.notifyLeaveStatusChange(updated, targetStatus).catch((err) => {
                console.warn('Failed to send leave status notification:', err.message);
            });
            return sendSuccess(res, updated, `Leave request marked as ${targetStatus}`);
        }
        catch (error) {
            return sendError(res, 'Failed to update leave status', 500, error.message);
        }
    }
}
