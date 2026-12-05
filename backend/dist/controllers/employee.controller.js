import crypto from 'crypto';
import { EmployeeService } from '../services/employee.service.js';
import { IdCardService } from '../services/idCard.service.js';
import { SocketService } from '../services/socket.service.js';
import { sendSuccess, sendNotFound, sendError, sendForbidden } from '../utils/response.js';
import { updateCompensationSchema, updateWorkingSiteSchema } from '../validators/compensation.validator.js';
import { getAuthorizedEmployeeScope } from '../utils/teamScope.js';
export class EmployeeController {
    static async index(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getAuthorizedEmployeeScope(req.user);
            const { department, status, search, page, limit, paginated, sortBy, sortOrder } = req.query;
            const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
            const host = req.headers['x-forwarded-host'] || req.get('host') || 'api.cmkhr.com';
            const apiBase = `${proto}://${host}/api/v1`;
            const result = await EmployeeService.getEmployees(companyId, { department, status, search, page, limit, paginated, sortBy, sortOrder }, apiBase, scope);
            return sendSuccess(res, result, 'Company employees retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch employees', 500, error.message);
        }
    }
    static async show(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
            const host = req.headers['x-forwarded-host'] || req.get('host') || 'api.cmkhr.com';
            const apiBase = `${proto}://${host}/api/v1`;
            const scope = await getAuthorizedEmployeeScope(req.user);
            const caller = {
                role: req.user.role,
                employeeId: req.user.employee?.id,
            };
            const employee = await EmployeeService.getEmployeeById(companyId, id, caller, apiBase);
            if (!scope.isEmployeeAuthorized(employee.id, { allowSelf: true })) {
                return sendForbidden(res, 'Access denied: You are not authorized to view this employee record');
            }
            return sendSuccess(res, employee, 'Employee details retrieved successfully');
        }
        catch (error) {
            if (error.message === 'EMPLOYEE_NOT_FOUND') {
                return sendNotFound(res, 'Employee not found');
            }
            return sendError(res, 'Failed to fetch employee details', 500, error.message);
        }
    }
    static async getEligibleManagers(req, res) {
        try {
            const companyId = req.user.companyId;
            const excludeId = req.query.excludeId;
            const managers = await EmployeeService.getEligibleManagers(companyId, excludeId);
            return sendSuccess(res, managers, 'Eligible reporting managers retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch eligible managers', 500, error.message);
        }
    }
    static async update(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const targetId = id === 'me' ? (req.user.employee?.id || req.user.id) : id;
            const isElevated = req.user.role === 'super_admin' || req.user.role === 'hr_manager';
            const isSelf = id === 'me' ||
                req.user.employee?.id === id ||
                req.user.id === id ||
                req.user.employee?.employeeCode === id;
            if (!isElevated && !isSelf) {
                return sendForbidden(res, 'Access denied: You are not authorized to edit this employee record');
            }
            // If regular employee editing own profile, restrict mutable fields to non-privileged contact details
            let updatePayload = req.body;
            if (!isElevated) {
                if (req.body.allowMobilePunch !== undefined) {
                    return sendForbidden(res, 'Only HR or Super Admin can modify mobile punch permissions');
                }
                const allowedKeys = ['phone', 'avatar', 'name'];
                updatePayload = {};
                for (const key of allowedKeys) {
                    if (req.body[key] !== undefined) {
                        updatePayload[key] = req.body[key];
                    }
                }
            }
            const updaterId = req.user.employee?.id || req.user.id;
            const updated = await EmployeeService.updateEmployee(companyId, targetId, updatePayload, updaterId);
            SocketService.emitEmployeeUpdated(companyId, updated);
            return sendSuccess(res, updated, 'Employee profile updated successfully');
        }
        catch (error) {
            const msg = String(error?.message || '');
            if (msg.startsWith('CTC_REQUIRED') ||
                msg.startsWith('REASON_REQUIRED') ||
                msg.startsWith('PAID_PAYSLIPS_CONFLICT')) {
                return sendError(res, msg, 400, msg);
            }
            if (msg === 'EMPLOYEE_NOT_FOUND') {
                return sendNotFound(res, 'Employee not found');
            }
            return sendError(res, 'Failed to update employee', 500, error.message);
        }
    }
    static async delete(req, res) {
        try {
            const companyId = req.user.companyId;
            if (req.user.role !== 'super_admin' && req.user.role !== 'hr_manager') {
                return sendForbidden(res, 'Access denied: Only Super Admin and HR Managers can deactivate employees');
            }
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            await EmployeeService.deleteEmployee(companyId, id, req.user.id);
            return sendSuccess(res, null, 'Employee status marked as terminated');
        }
        catch (error) {
            return sendError(res, 'Failed to deactivate employee', 500, error.message);
        }
    }
    static async resetPassword(req, res) {
        try {
            const companyId = req.user.companyId;
            if (req.user.role !== 'super_admin' && req.user.role !== 'hr_manager') {
                return sendForbidden(res, 'Access denied: Only Super Admin and HR Managers can reset employee passwords');
            }
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { newPassword } = req.body;
            const updaterId = req.user.id;
            const meta = {
                ipAddress: req.ip || req.socket.remoteAddress,
                userAgent: req.headers['user-agent'],
            };
            const result = await EmployeeService.resetPassword(companyId, id, { newPassword }, updaterId, meta);
            return sendSuccess(res, result, `Password for ${result.employeeName} has been reset successfully`);
        }
        catch (error) {
            if (error.message === 'EMPLOYEE_NOT_FOUND') {
                return sendNotFound(res, 'Employee record not found');
            }
            return sendError(res, 'Failed to reset employee password', 500, error.message);
        }
    }
    static async exitEmployee(req, res) {
        try {
            const companyId = req.user.companyId;
            const updaterId = req.user.id;
            const updaterName = req.user.name;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { exitType, remarks, noticePeriod, lastWorkingDate } = req.body;
            if (!exitType || !['resignation', 'termination'].includes(exitType)) {
                return sendError(res, 'Invalid exit type. Must be "resignation" or "termination".', 400);
            }
            if (!remarks || typeof remarks !== 'string' || remarks.trim().length === 0) {
                return sendError(res, 'Exit remarks / justification are required.', 400);
            }
            const result = await EmployeeService.exitEmployee(companyId, id, {
                exitType,
                remarks: remarks.trim(),
                noticePeriod: noticePeriod || 'Immediate / Waived',
                lastWorkingDate: lastWorkingDate || new Date().toISOString().split('T')[0],
                updaterId,
                updaterName,
            });
            return sendSuccess(res, result, `Employee separation recorded as ${exitType}. Web & App enterprise access revoked.`);
        }
        catch (error) {
            return sendError(res, 'Failed to process employee exit', 500, error.message);
        }
    }
    static async updateCompensation(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const validated = updateCompensationSchema.parse(req.body);
            const structure = await EmployeeService.updateCompensation(companyId, id, validated, req.user.id);
            return sendSuccess(res, structure, 'Salary and compensation updated successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to update compensation', 400, error.message);
        }
    }
    static async updateWorkingSite(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const validated = updateWorkingSiteSchema.parse(req.body);
            const updated = await EmployeeService.updateWorkingSite(companyId, id, validated.workingSite, validated.workingSiteId, req.user.id);
            return sendSuccess(res, updated, 'Working site updated successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to update working site', 400, error.message);
        }
    }
    static async getPhoto(req, res) {
        try {
            res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Cross-Origin-Embedder-Policy', 'unsafe-none');
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const requestedSource = typeof req.query.source === 'string' ? req.query.source : undefined;
            const photo = await EmployeeService.getEmployeePhoto(id, requestedSource);
            if (!photo) {
                res.setHeader('Cache-Control', 'no-cache, must-revalidate');
                return res.redirect(302, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80');
            }
            if (photo.type === 'redirect') {
                res.setHeader('Cache-Control', 'no-cache, must-revalidate');
                return res.redirect(302, photo.url);
            }
            const hash = crypto.createHash('sha256').update(photo.buffer).digest('hex').slice(0, 16);
            const etag = `"photo-${id}-${hash}"`;
            const hasVersion = typeof req.query.v === 'string' && req.query.v.trim().length > 0;
            res.setHeader('Content-Type', photo.contentType);
            res.setHeader('Content-Length', photo.buffer.length);
            res.setHeader('Cache-Control', hasVersion ? 'public, max-age=31536000, immutable' : 'no-cache, must-revalidate');
            res.setHeader('ETag', etag);
            if (req.headers['if-none-match'] === etag) {
                return res.status(304).end();
            }
            return res.end(photo.buffer);
        }
        catch {
            res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            res.setHeader('Access-Control-Allow-Origin', '*');
            return res.redirect(302, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80');
        }
    }
    static async getProbation(req, res) {
        try {
            const companyId = req.user.companyId;
            const caller = {
                role: req.user.role,
                employeeId: req.user.employee?.id,
            };
            const employees = await EmployeeService.getProbationEmployees(companyId, caller);
            return sendSuccess(res, employees, 'Probation employees retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch probation employees', 500, error.message);
        }
    }
    static async confirm(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const userId = req.user.id;
            const confirmed = await EmployeeService.confirmEmployee(companyId, id, req.body, userId);
            return sendSuccess(res, confirmed, 'Employee probation confirmed successfully');
        }
        catch (error) {
            const status = error.message === 'EMPLOYEE_NOT_FOUND' ? 404 : 400;
            return sendError(res, error.message || 'Failed to confirm employee', status);
        }
    }
    static async extendProbation(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const userId = req.user.id;
            const { months, reason } = req.body;
            if (!months || Number(months) <= 0) {
                return sendError(res, 'Extension months must be greater than 0', 400);
            }
            if (!reason || !reason.trim()) {
                return sendError(res, 'A justification reason is required for probation extension', 400);
            }
            const updated = await EmployeeService.extendProbation(companyId, id, { months: Number(months), reason }, userId);
            return sendSuccess(res, updated, 'Employee probation extended successfully');
        }
        catch (error) {
            const status = error.message === 'EMPLOYEE_NOT_FOUND' ? 404 : 400;
            return sendError(res, error.message || 'Failed to extend probation', status);
        }
    }
    static async getIdCard(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
            const host = req.headers['x-forwarded-host'] || req.get('host') || 'api.cmkhr.com';
            const apiBase = `${proto}://${host}/api/v1`;
            const caller = {
                userId: req.user.id,
                role: req.user.role,
                employeeId: req.user.employee?.id,
                ipAddress: req.ip || req.socket.remoteAddress,
                userAgent: req.headers['user-agent'],
            };
            const cardData = await IdCardService.getIdCardData(companyId, id, caller, apiBase);
            return sendSuccess(res, cardData, 'Employee ID card details retrieved successfully');
        }
        catch (error) {
            if (error.message === 'EMPLOYEE_NOT_FOUND') {
                return sendNotFound(res, 'Employee not found');
            }
            if (error.message === 'FORBIDDEN') {
                return sendForbidden(res, 'Access denied: You are not authorized to view this employee ID card');
            }
            if (error.message === 'INACTIVE_EMPLOYEE_FORBIDDEN') {
                return sendForbidden(res, 'Access denied: Inactive or terminated employee cards cannot be accessed via self-service');
            }
            return sendError(res, 'Failed to fetch ID card data', 500, error.message);
        }
    }
    static async bulkUpdateMobilePunch(req, res) {
        try {
            const companyId = req.user.companyId;
            const isElevated = req.user.role === 'super_admin' || req.user.role === 'hr_manager';
            if (!isElevated) {
                return sendForbidden(res, 'Only HR or Super Admin can bulk modify mobile punch permissions');
            }
            const { employeeIds, allowMobilePunch } = req.body;
            if (!Array.isArray(employeeIds) || employeeIds.length === 0) {
                return sendError(res, 'employeeIds must be a non-empty array of employee IDs', 400);
            }
            if (typeof allowMobilePunch !== 'boolean') {
                return sendError(res, 'allowMobilePunch boolean is required', 400);
            }
            const updaterId = req.user.employee?.id || req.user.id;
            const result = await EmployeeService.bulkUpdateMobilePunch(companyId, employeeIds, allowMobilePunch, updaterId);
            return sendSuccess(res, result, `Mobile punch ${allowMobilePunch ? 'enabled' : 'disabled'} for ${result.count} employees`);
        }
        catch (error) {
            return sendError(res, 'Failed to bulk update mobile punch permissions', 500, error.message);
        }
    }
}
