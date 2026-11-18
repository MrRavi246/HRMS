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
            else if (scope.isManager || scope.teamEmployeeIds.length > 0) {
                // Department Managers and reporting managers see direct reportees + themselves
                employeeIds = [...scope.teamEmployeeIds, ...(callerEmpId ? [callerEmpId] : [])];
            }
            else {
                // Regular employees: return own leaves
                employeeIds = callerEmpId ? [callerEmpId] : [];
            }
            const { status, search, startDate, endDate, role, page, limit, paginated } = req.query;
            let substituteEmployeeId = undefined;
            let includeCoveringForEmpId = undefined;
            if (role === 'substitute') {
                substituteEmployeeId = callerEmpId || 'none';
                employeeIds = undefined;
            }
            else if (role === 'applicant') {
                employeeIds = callerEmpId ? [callerEmpId] : ['none'];
            }
            else if (!req.query.employeeId && callerEmpId && !scope.isCompanyWide) {
                // When general request query without specific role, include colleague requests where caller is nominated substitute
                includeCoveringForEmpId = callerEmpId;
            }
            const requests = await LeaveService.getRequests(companyId, employeeIds, {
                status,
                search,
                startDate,
                endDate,
                role,
                substituteEmployeeId,
                includeCoveringForEmpId,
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
                substituteEmployeeId: req.body.substituteEmployeeId,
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
                substituteEmployeeId: req.body.substituteEmployeeId || null,
                handoverNotes: req.body.handoverNotes || null,
            });
            return sendSuccess(res, leave, 'Leave application submitted successfully', 201);
        }
        catch (error) {
            const isClientError = error.message?.includes('SUBSTITUTE_REQUIRED') ||
                error.message?.includes('SUBSTITUTE_INELIGIBLE') ||
                error.message?.includes('SUBSTITUTE_UNAVAILABLE') ||
                error.message?.includes('SUBSTITUTE_COMMITMENT_CONFLICT') ||
                error.message?.includes('PROBATION_NO_LEAVE') ||
                error.message?.includes('MONTHLY_LEAVE_LIMIT_EXCEEDED') ||
                error.message?.includes('SANDWICH_LEAVE_NOT_ALLOWED') ||
                error.message?.includes('INSUFFICIENT_LEAVE_BALANCE') ||
                error.message?.includes('NO_WORKING_DAYS_IN_RANGE') ||
                error.message?.includes('OVERLAPPING_LEAVE');
            return sendError(res, error.message || 'Failed to submit leave request', isClientError ? 400 : 500, error.message);
        }
    }
    static async getCandidates(req, res) {
        try {
            const companyId = req.user.companyId;
            const target = req.query.employeeId || req.user.employee?.id || req.user.id;
            const employeeId = (await resolveEmployeeId(companyId, target)) || req.user.employee?.id || '';
            if (!employeeId) {
                return sendError(res, 'No employee record linked to account', 400);
            }
            const { startDate, endDate, session } = req.query;
            if (!startDate || !endDate) {
                return sendError(res, 'Start date and end date are required parameters', 400);
            }
            const candidates = await LeaveService.getCandidates(companyId, employeeId, {
                startDate,
                endDate,
                session,
            });
            return sendSuccess(res, candidates, 'Eligible substitute candidates retrieved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to fetch substitute candidates', 500, error.message);
        }
    }
    static async reassignSubstitute(req, res) {
        try {
            const companyId = req.user.companyId;
            const callerUserId = req.user.id;
            const callerName = req.user.name;
            const callerRole = req.user.role;
            const callerEmpId = req.user.employee?.id || null;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { substituteEmployeeId, handoverNotes, remarks } = req.body;
            if (!substituteEmployeeId) {
                return sendError(res, 'Please specify the new substitute employee ID', 400);
            }
            const actor = {
                userId: callerUserId,
                employeeId: callerEmpId,
                name: callerName,
                role: callerRole,
            };
            const updated = await LeaveService.reassignSubstitute(companyId, id, substituteEmployeeId, actor, handoverNotes, remarks);
            return sendSuccess(res, updated, 'Substitute colleague reassigned successfully');
        }
        catch (error) {
            const isClientError = error.message?.includes('SUBSTITUTE_INELIGIBLE') ||
                error.message?.includes('SUBSTITUTE_UNAVAILABLE') ||
                error.message?.includes('INVALID_STATE');
            const isForbidden = error.message?.includes('FORBIDDEN');
            return sendError(res, error.message || 'Failed to reassign substitute', isForbidden ? 403 : isClientError ? 400 : 500, error.message);
        }
    }
    static async getTimeline(req, res) {
        try {
            const companyId = req.user.companyId;
            const viewerUserId = req.user.id;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const timeline = await LeaveService.getTimeline(companyId, id, viewerUserId);
            return sendSuccess(res, timeline, 'Leave timeline retrieved successfully');
        }
        catch (error) {
            const isNotFound = error.message?.includes('NOT_FOUND');
            const isForbidden = error.message?.includes('ACCESS_DENIED');
            return sendError(res, error.message || 'Failed to fetch leave timeline', isNotFound ? 404 : isForbidden ? 403 : 500, error.message);
        }
    }
    static async getPendingApprovals(req, res) {
        try {
            const companyId = req.user.companyId;
            const viewerUserId = req.user.id;
            const approvals = await LeaveService.getPendingApprovals(companyId, viewerUserId);
            return sendSuccess(res, approvals, 'Pending approval inbox retrieved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to fetch pending approvals', 500, error.message);
        }
    }
    static async updateStatus(req, res) {
        try {
            const companyId = req.user.companyId;
            const approverId = req.user.id;
            const approverRole = req.user.role;
            const callerName = req.user.name;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status, action, rejectionReason, remarks, substituteEmployeeId } = req.body;
            const updated = await LeaveService.updateStatus(companyId, id, status, approverId, approverRole, rejectionReason, action, remarks, callerName, substituteEmployeeId);
            return sendSuccess(res, updated, 'Leave status updated successfully');
        }
        catch (error) {
            const isConflict = error.statusCode === 409 || error.message?.includes('CONFLICT');
            const isForbidden = error.statusCode === 403 ||
                error.message?.includes('FORBIDDEN') ||
                error.message?.includes('NO_SELF_APPROVAL') ||
                error.message?.includes('Access denied');
            const isClientError = error.statusCode === 400 ||
                error.message?.includes('INVALID') ||
                error.message?.includes('REQUIRED') ||
                error.message?.includes('WAITING');
            const isNotFound = error.message?.includes('NOT_FOUND');
            const statusCode = isConflict ? 409 : isForbidden ? 403 : isNotFound ? 404 : isClientError ? 400 : 500;
            return sendError(res, error.message || 'Failed to update leave status', statusCode, error.message);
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
