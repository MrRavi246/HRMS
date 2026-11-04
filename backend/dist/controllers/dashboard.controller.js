import { prisma } from '../config/prisma.js';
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
    /** Critical stats (<20ms) for immediate KPI rendering */
    static async getOverviewStats(req, res) {
        try {
            const companyId = req.user.companyId;
            const data = await DashboardService.getOverviewStats(companyId);
            return sendSuccess(res, data, 'Overview stats retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch overview stats', 500, error.message);
        }
    }
    /** Charts (attendance trend + recruitment funnel) */
    static async getOverviewCharts(req, res) {
        try {
            const companyId = req.user.companyId;
            const data = await DashboardService.getOverviewCharts(companyId);
            return sendSuccess(res, data, 'Overview charts retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch overview charts', 500, error.message);
        }
    }
    /** Department & Branch breakdown */
    static async getOverviewDepartments(req, res) {
        try {
            const companyId = req.user.companyId;
            const data = await DashboardService.getOverviewDepartments(companyId);
            return sendSuccess(res, data, 'Overview departments retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch overview departments', 500, error.message);
        }
    }
    /** Recent activity, new joiners, upcoming events */
    static async getOverviewActivity(req, res) {
        try {
            const companyId = req.user.companyId;
            const data = await DashboardService.getOverviewActivity(companyId);
            return sendSuccess(res, data, 'Overview activity retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch overview activity', 500, error.message);
        }
    }
    /** Department / team scoped aggregation for Department Manager dashboard. */
    static async getManagerOverview(req, res) {
        try {
            const companyId = req.user.companyId;
            let managerEmployeeId = req.user.employee?.id;
            if (!managerEmployeeId && req.user.id) {
                const emp = await prisma.employee.findUnique({
                    where: { userId: req.user.id },
                    select: { id: true, department: true },
                });
                if (emp)
                    managerEmployeeId = emp.id;
            }
            const department = req.user.employee?.department;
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
