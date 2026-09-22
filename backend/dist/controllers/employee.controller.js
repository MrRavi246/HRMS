import { EmployeeService } from '../services/employee.service.js';
import { sendSuccess, sendNotFound, sendError, sendForbidden } from '../utils/response.js';
import { updateCompensationSchema, updateWorkingSiteSchema } from '../validators/compensation.validator.js';
export class EmployeeController {
    static async index(req, res) {
        try {
            const companyId = req.user.companyId;
            const { department, status, search } = req.query;
            const employees = await EmployeeService.getEmployees(companyId, { department, status, search });
            return sendSuccess(res, employees, 'Company employees retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch employees', 500, error.message);
        }
    }
    static async show(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const caller = {
                role: req.user.role,
                employeeId: req.user.employee?.id,
            };
            const employee = await EmployeeService.getEmployeeById(companyId, id, caller);
            return sendSuccess(res, employee, 'Employee details retrieved successfully');
        }
        catch (error) {
            if (error.message === 'EMPLOYEE_NOT_FOUND') {
                return sendNotFound(res, 'Employee not found');
            }
            return sendError(res, 'Failed to fetch employee details', 500, error.message);
        }
    }
    static async update(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const isElevated = req.user.role === 'super_admin' || req.user.role === 'hr_manager';
            const isSelf = req.user.employee?.id === id;
            if (!isElevated && !isSelf) {
                return sendForbidden(res, 'Access denied: You are not authorized to edit this employee record');
            }
            // If regular employee editing own profile, restrict mutable fields to non-privileged contact details
            let updatePayload = req.body;
            if (!isElevated) {
                const allowedKeys = ['phone', 'avatar', 'name'];
                updatePayload = {};
                for (const key of allowedKeys) {
                    if (req.body[key] !== undefined) {
                        updatePayload[key] = req.body[key];
                    }
                }
            }
            const updated = await EmployeeService.updateEmployee(companyId, id, updatePayload);
            return sendSuccess(res, updated, 'Employee profile updated successfully');
        }
        catch (error) {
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
            await EmployeeService.deleteEmployee(companyId, id);
            return sendSuccess(res, null, 'Employee status marked as terminated');
        }
        catch (error) {
            return sendError(res, 'Failed to deactivate employee', 500, error.message);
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
}
