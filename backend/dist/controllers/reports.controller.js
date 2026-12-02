import { ReportsService } from '../services/reports.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { getAuthorizedEmployeeScope } from '../utils/teamScope.js';
export class ReportsController {
    /**
     * GET /reports/catalog
     * Returns list of all available reports grouped into categories (payroll hidden for department managers)
     */
    static async getCatalog(req, res) {
        try {
            const companyId = req.user?.companyId;
            const userRole = req.user?.role || 'super_admin';
            const catalog = await ReportsService.getCatalog(companyId, userRole);
            return sendSuccess(res, catalog, 'Report catalog retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch report catalog', 500, error.message);
        }
    }
    /**
     * GET /reports/data/:reportKey
     * Generates real-time report data with filters and KPI summaries (scoped to direct team for managers)
     */
    static async getReportData(req, res) {
        try {
            const companyId = req.user.companyId;
            const reportKey = Array.isArray(req.params.reportKey) ? req.params.reportKey[0] : req.params.reportKey;
            const scope = await getAuthorizedEmployeeScope(req.user);
            const filters = {
                startDate: req.query.startDate,
                endDate: req.query.endDate,
                month: req.query.month,
                year: req.query.year ? parseInt(req.query.year, 10) : undefined,
                department: req.query.department,
                branch: req.query.branch,
                designation: req.query.designation,
                status: req.query.status,
                attendance: req.query.attendance,
                groupBy: req.query.groupBy || undefined,
                employeeId: req.query.employeeId,
                search: req.query.search,
            };
            const result = await ReportsService.generateReport(companyId, reportKey, filters, req.user.role, req.user.employee?.department, scope);
            return sendSuccess(res, result, `Report "${reportKey}" generated successfully`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to generate report', 400);
        }
    }
    /**
     * GET /reports/export/:reportKey
     * Downloads report spreadsheet in Excel (.xlsx) or CSV format (scoped to direct team for managers)
     */
    static async exportReport(req, res) {
        try {
            const companyId = req.user.companyId;
            const reportKey = Array.isArray(req.params.reportKey) ? req.params.reportKey[0] : req.params.reportKey;
            const format = (req.query.format || 'xlsx').toLowerCase();
            const scope = await getAuthorizedEmployeeScope(req.user);
            const filters = {
                startDate: req.query.startDate,
                endDate: req.query.endDate,
                month: req.query.month,
                year: req.query.year ? parseInt(req.query.year, 10) : undefined,
                department: req.query.department,
                branch: req.query.branch,
                designation: req.query.designation,
                status: req.query.status,
                attendance: req.query.attendance,
                groupBy: req.query.groupBy || undefined,
                employeeId: req.query.employeeId,
                search: req.query.search,
            };
            const { buffer, filename, mimeType } = await ReportsService.exportReport(companyId, reportKey, filters, req.user.role, req.user.employee?.department, format, scope);
            res.setHeader('Content-Type', mimeType);
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            return res.status(200).send(buffer);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to export report', 500);
        }
    }
}
