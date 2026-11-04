import { EmployeeMasterService } from '../services/employeeMaster.service.js';
import { sendSuccess, sendNotFound, sendError, sendForbidden } from '../utils/response.js';
import { getAuthorizedEmployeeScope } from '../utils/teamScope.js';
export class EmployeeMasterController {
    /**
     * GET /api/v1/employee-masters/pending-tracker
     * Pending tracker for HR & Admins / Managers (scoped to direct team)
     */
    static async getPendingTracker(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getAuthorizedEmployeeScope(req.user);
            const { department, status, search, missingSection } = req.query;
            const tracker = await EmployeeMasterService.getPendingTracker(companyId, {
                department,
                status,
                search,
                missingSection,
                scope,
            });
            return sendSuccess(res, tracker, 'Employee master pending tracker retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch employee master tracker', 500, error.message);
        }
    }
    /**
     * GET /api/v1/employee-masters/:id or /api/v1/employees/:id/master
     * Get single employee master dossier
     */
    static async show(req, res) {
        try {
            const companyId = req.user.companyId;
            const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const targetId = rawId === 'me' ? (req.user.employee?.id || req.user.id) : rawId;
            const scope = await getAuthorizedEmployeeScope(req.user);
            const caller = {
                role: req.user.role,
                employeeId: req.user.employee?.id,
            };
            const result = await EmployeeMasterService.getMaster(companyId, targetId, caller);
            if (!scope.isEmployeeAuthorized(result.employee.id, { allowSelf: true })) {
                return sendForbidden(res, 'Access denied: You are not authorized to view this employee dossier');
            }
            return sendSuccess(res, result, 'Employee master details retrieved successfully');
        }
        catch (error) {
            if (error.message === 'EMPLOYEE_NOT_FOUND') {
                return sendNotFound(res, 'Employee record not found');
            }
            return sendError(res, 'Failed to fetch employee master', 500, error.message);
        }
    }
    /**
     * PUT /api/v1/employee-masters/:id or /api/v1/employees/:id/master
     * Update employee master dossier
     */
    static async update(req, res) {
        try {
            const companyId = req.user.companyId;
            const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const targetId = rawId === 'me' ? (req.user.employee?.id || req.user.id) : rawId;
            const updater = {
                role: req.user.role,
                employeeId: req.user.employee?.id,
                userId: req.user.id,
            };
            const updated = await EmployeeMasterService.updateMaster(companyId, targetId, req.body, updater);
            return sendSuccess(res, updated, 'Employee master dossier updated successfully');
        }
        catch (error) {
            if (error.message?.startsWith('VALIDATION_ERROR:')) {
                return sendError(res, error.message.replace('VALIDATION_ERROR: ', ''), 400);
            }
            if (error.message === 'ACCESS_DENIED') {
                return sendForbidden(res, 'Access denied: You are not authorized to update this employee master');
            }
            if (error.message === 'EMPLOYEE_NOT_FOUND') {
                return sendNotFound(res, 'Employee record not found');
            }
            return sendError(res, 'Failed to update employee master', 500, error.message);
        }
    }
    /**
     * POST /api/v1/employee-masters/:id/verify
     * HR approval or change request
     */
    static async verify(req, res) {
        try {
            const companyId = req.user.companyId;
            if (req.user.role !== 'super_admin' && req.user.role !== 'hr_manager') {
                return sendForbidden(res, 'Access denied: Only HR or Admins can verify master dossiers');
            }
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status, notes, rejectionReason } = req.body;
            if (!['verified', 'rejected', 'in_review'].includes(status)) {
                return sendError(res, 'Invalid verification status', 400);
            }
            const updated = await EmployeeMasterService.verifyMaster(companyId, id, status, {
                notes,
                rejectionReason,
                verifiedBy: req.user.name || 'HR Administrator'
            });
            return sendSuccess(res, updated, `Employee master dossier status marked as ${status}`);
        }
        catch (error) {
            return sendError(res, 'Failed to update verification status', 500, error.message);
        }
    }
    /**
     * POST /api/v1/employee-masters/:id/remind
     * Send reminder nudge to employee
     */
    static async remind(req, res) {
        try {
            const companyId = req.user.companyId;
            if (req.user.role !== 'super_admin' && req.user.role !== 'hr_manager') {
                return sendForbidden(res, 'Access denied: Only HR or Admins can send reminders');
            }
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { note } = req.body || {};
            const result = await EmployeeMasterService.sendReminder(companyId, id, note);
            return sendSuccess(res, result, 'Reminder notification dispatched to employee');
        }
        catch (error) {
            return sendError(res, 'Failed to send reminder', 500, error.message);
        }
    }
}
