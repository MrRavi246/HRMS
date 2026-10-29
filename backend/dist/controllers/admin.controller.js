import { AdminService } from '../services/admin.service.js';
import { AuditService } from '../services/audit.service.js';
import { sendSuccess, sendForbidden, sendNotFound, sendError, sendValidation } from '../utils/response.js';
export class AdminController {
    static async getUsers(req, res) {
        try {
            const companyId = req.user.companyId;
            const users = await AdminService.getUsers(companyId);
            return sendSuccess(res, users, 'Users retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch enterprise users', 500, error.message);
        }
    }
    static async createUser(req, res) {
        try {
            const companyId = req.user.companyId;
            const adminUser = { id: req.user.id, email: req.user.email };
            const meta = { ipAddress: req.ip, userAgent: req.headers['user-agent'] };
            const result = await AdminService.createUser(companyId, req.body, adminUser, meta);
            return sendSuccess(res, result, 'User and employee account created successfully', 201);
        }
        catch (error) {
            if (error.message === 'EMAIL_ALREADY_EXISTS') {
                return sendValidation(res, 'A user with this email address already exists in the system', {
                    email: ['Email already taken'],
                });
            }
            return sendError(res, 'Failed to create user', 500, error.message);
        }
    }
    static async createBulkUsers(req, res) {
        try {
            const companyId = req.user.companyId;
            const adminUser = { id: req.user.id, email: req.user.email };
            const meta = { ipAddress: req.ip, userAgent: req.headers['user-agent'] };
            const employees = Array.isArray(req.body.employees) ? req.body.employees : [];
            if (employees.length === 0) {
                return sendValidation(res, 'No employees provided for bulk import');
            }
            const result = await AdminService.createBulkUsers(companyId, employees, adminUser, meta);
            return sendSuccess(res, result, `Bulk import completed: ${result.createdCount} employees created`, 201);
        }
        catch (error) {
            return sendError(res, 'Failed to process bulk import', 500, error.message);
        }
    }
    static async createDepartment(req, res) {
        try {
            const companyId = req.user.companyId;
            const adminUser = { id: req.user.id, email: req.user.email };
            const meta = { ipAddress: req.ip, userAgent: req.headers['user-agent'] };
            const result = await AdminService.createDepartment(companyId, req.body, adminUser, meta);
            return sendSuccess(res, result, 'Department created successfully', 201);
        }
        catch (error) {
            if (error.message === 'DEPARTMENT_CODE_EXISTS') {
                return sendValidation(res, 'A department with this code already exists', { code: ['Code already exists'] });
            }
            return sendError(res, 'Failed to create department', 500, error.message);
        }
    }
    static async toggleUserStatus(req, res) {
        try {
            const companyId = req.user.companyId;
            const adminUserId = req.user.id;
            const targetUserId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const meta = { ipAddress: req.ip, userAgent: req.headers['user-agent'] };
            const updated = await AdminService.toggleUserStatus(companyId, targetUserId, adminUserId, meta);
            return sendSuccess(res, updated, `User access status updated to '${updated.status}'`);
        }
        catch (error) {
            if (error.message === 'CANNOT_SUSPEND_SELF') {
                return sendForbidden(res, 'You cannot revoke your own super admin access');
            }
            if (error.message === 'USER_NOT_FOUND') {
                return sendNotFound(res, 'Target user not found');
            }
            return sendError(res, 'Failed to update user status', 500, error.message);
        }
    }
    static async getRoles(req, res) {
        try {
            const roles = await AdminService.getRoles();
            return sendSuccess(res, roles, 'System roles retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch roles', 500, error.message);
        }
    }
    static async updateUserRoleAndPermissions(req, res) {
        try {
            const companyId = req.user.companyId;
            const adminUser = { id: req.user.id, email: req.user.email, role: req.user.role };
            const targetUserId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const meta = { ipAddress: req.ip, userAgent: req.headers['user-agent'] };
            const updated = await AdminService.updateUserRoleAndPermissions(companyId, targetUserId, req.body, adminUser, meta);
            return sendSuccess(res, updated, `User permissions & role updated successfully`);
        }
        catch (error) {
            if (error.message === 'CANNOT_DEMOTE_OWN_SUPER_ADMIN') {
                return sendForbidden(res, 'You cannot remove your own Super Admin rights');
            }
            if (error.message === 'USER_NOT_FOUND') {
                return sendNotFound(res, 'Target user not found');
            }
            if (error.message === 'INVALID_ROLE_SPECIFIED') {
                return sendValidation(res, 'Specified security role does not exist');
            }
            return sendError(res, 'Failed to update user role and permissions', 500, error.message);
        }
    }
    static async getDepartments(req, res) {
        try {
            const companyId = req.user.companyId;
            const departments = await AdminService.getDepartments(companyId);
            return sendSuccess(res, departments, 'Departments retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch departments', 500, error.message);
        }
    }
    static async getOrgHierarchy(req, res) {
        try {
            const companyId = req.user.companyId;
            const hierarchy = await AdminService.getOrgHierarchy(companyId);
            return sendSuccess(res, hierarchy, 'Hierarchy tree retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch organization hierarchy', 500, error.message);
        }
    }
    static async getAuditLogs(req, res) {
        try {
            const companyId = req.user.companyId;
            const { category, action, actorId, targetType, targetId, result, source, module, event, search, startDate, endDate, page, limit, paginated, sortBy, sortOrder, } = req.query;
            const logs = await AdminService.getAuditLogs(companyId, {
                category: category || module,
                action: action || event,
                actorId: actorId,
                targetType: targetType,
                targetId: targetId,
                result: result,
                source: source,
                search: search,
                startDate: startDate,
                endDate: endDate,
                page: page ? Number(page) : undefined,
                limit: limit ? Number(limit) : undefined,
                paginated: paginated === 'true' || paginated === undefined, // default to paginated for scale
                sortBy: sortBy,
                sortOrder: sortOrder,
            }, req.user ? { role: req.user.role, id: req.user.id } : undefined);
            return sendSuccess(res, logs, 'Audit logs retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch enterprise audit logs', 500, error.message);
        }
    }
    static async getAuditLogDetail(req, res) {
        try {
            const companyId = req.user.companyId;
            const logId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const log = await AuditService.getAuditLogById(companyId, logId, req.user ? { role: req.user.role, id: req.user.id } : undefined);
            if (!log) {
                return sendNotFound(res, 'Audit log record not found');
            }
            return sendSuccess(res, log, 'Audit log detail retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to retrieve audit log detail', 500, error.message);
        }
    }
    static async exportAuditLogs(req, res) {
        try {
            const companyId = req.user.companyId;
            const format = (req.query.format === 'csv' ? 'csv' : 'xlsx');
            const { category, action, actorId, targetType, targetId, result, source, search, startDate, endDate, } = req.query;
            const exportResult = await AuditService.exportAuditLogs(companyId, {
                category: category,
                action: action,
                actorId: actorId,
                targetType: targetType,
                targetId: targetId,
                result: result,
                source: source,
                search: search,
                startDate: startDate,
                endDate: endDate,
            }, req.user ? { role: req.user.role, id: req.user.id, email: req.user.email } : undefined, format, { ipAddress: req.ip, userAgent: req.headers['user-agent'] });
            res.setHeader('Content-Type', exportResult.mimeType);
            res.setHeader('Content-Disposition', `attachment; filename="${exportResult.fileName}"`);
            res.setHeader('Content-Length', exportResult.buffer.length);
            return res.end(exportResult.buffer);
        }
        catch (error) {
            return sendError(res, 'Failed to export audit logs', 500, error.message);
        }
    }
    static async getAuditStats(req, res) {
        try {
            const companyId = req.user.companyId;
            const stats = await AdminService.getAuditStats(companyId);
            return sendSuccess(res, stats, 'Audit statistics retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch audit stats', 500, error.message);
        }
    }
    static async getBranches(req, res) {
        try {
            const companyId = req.user.companyId;
            const branches = await AdminService.getBranches(companyId);
            return sendSuccess(res, branches, 'Company branches retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch company branches', 500, error.message);
        }
    }
    static async createBranch(req, res) {
        try {
            const companyId = req.user.companyId;
            const branch = await AdminService.createBranch(companyId, req.body);
            return sendSuccess(res, branch, 'Branch created successfully', 201);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to create branch', 400, error.message);
        }
    }
    static async updateBranch(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = String(req.params.id);
            const branch = await AdminService.updateBranch(companyId, id, req.body);
            return sendSuccess(res, branch, 'Branch updated successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to update branch', 400, error.message);
        }
    }
    static async deleteBranch(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = String(req.params.id);
            const result = await AdminService.deleteBranch(companyId, id);
            return sendSuccess(res, result, 'Branch location deleted successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to delete branch', 400, error.message);
        }
    }
    static async getBranchEmployees(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = String(req.params.id);
            const employees = await AdminService.getBranchEmployees(companyId, id);
            return sendSuccess(res, employees, 'Branch workforce retrieved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to fetch branch employees', 400, error.message);
        }
    }
    static async getDesignations(req, res) {
        try {
            const companyId = req.user.companyId;
            const designations = await AdminService.getDesignations(companyId);
            return sendSuccess(res, designations, 'Designations retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch designations', 500, error.message);
        }
    }
    static async createDesignation(req, res) {
        try {
            const companyId = req.user.companyId;
            const designation = await AdminService.createDesignation(companyId, req.body);
            return sendSuccess(res, designation, 'Designation created successfully', 201);
        }
        catch (error) {
            return sendError(res, 'Failed to create designation', 500, error.message);
        }
    }
    static async getSettings(req, res) {
        try {
            const companyId = req.user.companyId;
            const settings = await AdminService.getSettings(companyId);
            return sendSuccess(res, settings, 'System settings retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch settings', 500, error.message);
        }
    }
    static async updateSettings(req, res) {
        try {
            const companyId = req.user.companyId;
            const adminUser = { id: req.user.id, email: req.user.email };
            const settings = await AdminService.updateSettings(companyId, req.body, adminUser);
            return sendSuccess(res, settings, 'System settings updated successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to update settings', 500, error.message);
        }
    }
}
