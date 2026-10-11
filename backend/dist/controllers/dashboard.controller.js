import { DashboardService } from '../services/dashboard.service.js';
import { sendSuccess, sendError, sendForbidden } from '../utils/response.js';
export class DashboardController {
    /** Company-wide aggregation for Super Admin / HR Manager / Admin dashboards. */
    static async getOverview(req, res) {
        try {
            const companyId = req.user.companyId;
            const data = await DashboardService.getCompanyOverview(companyId);
            return sendSuccess(res, data, 'Dashboard overview retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch dashboard overview', 500, error.message);
        }
    }
    /** Department / team scoped aggregation for Department Manager dashboard. */
    static async getManagerOverview(req, res) {
        try {
            const companyId = req.user.companyId;
            const managerEmployeeId = req.user.employee?.id;
            const department = req.query.department || req.user.employee?.department;
            const data = await DashboardService.getManagerOverview(companyId, managerEmployeeId, department);
            return sendSuccess(res, data, 'Manager dashboard retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch manager dashboard', 500, error.message);
        }
    }
    /** Self-scoped aggregation for the Employee dashboard. */
    static async getMyOverview(req, res) {
        try {
            const companyId = req.user.companyId;
            const employeeId = req.user.employee?.id;
            if (!employeeId)
                return sendForbidden(res, 'No employee profile linked to this account');
            const data = await DashboardService.getEmployeeOverview(companyId, employeeId);
            return sendSuccess(res, data, 'Employee dashboard retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch employee dashboard', 500, error.message);
        }
    }
}
