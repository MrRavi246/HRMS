import { Request, Response } from 'express';
import { ReportsService, ReportFilterParams } from '../services/reports.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { getAuthorizedEmployeeScope } from '../utils/teamScope.js';

export class ReportsController {
  /**
   * GET /reports/catalog
   * Returns list of all available reports grouped into categories (payroll hidden for department managers)
   */
  static async getCatalog(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      const userRole = req.user?.role || 'super_admin';
      const catalog = await ReportsService.getCatalog(companyId, userRole);
      return sendSuccess(res, catalog, 'Report catalog retrieved successfully');
    } catch (error: any) {
      return sendError(res, 'Failed to fetch report catalog', 500, error.message);
    }
  }

  /**
   * GET /reports/data/:reportKey
   * Generates real-time report data with filters and KPI summaries (scoped to direct team for managers)
   */
  static async getReportData(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const reportKey = Array.isArray(req.params.reportKey) ? req.params.reportKey[0] : req.params.reportKey;
      const scope = await getAuthorizedEmployeeScope(req.user!);

      const filters: ReportFilterParams = {
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
        month: req.query.month as string,
        year: req.query.year ? parseInt(req.query.year as string, 10) : undefined,
        department: req.query.department as string | string[] | undefined,
        branch: req.query.branch as string | string[] | undefined,
        designation: req.query.designation as string | string[] | undefined,
        status: req.query.status as string | string[] | undefined,
        attendance: req.query.attendance as string | string[] | undefined,
        groupBy: (req.query.groupBy as 'employee' | 'designation' | undefined) || undefined,
        employeeId: req.query.employeeId as string,
        search: req.query.search as string,
      };

      const result = await ReportsService.generateReport(
        companyId,
        reportKey,
        filters,
        req.user!.role,
        req.user!.employee?.department,
        scope
      );

      return sendSuccess(res, result, `Report "${reportKey}" generated successfully`);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to generate report', 400);
    }
  }

  /**
   * GET /reports/export/:reportKey
   * Downloads report spreadsheet in Excel (.xlsx) or CSV format (scoped to direct team for managers)
   */
  static async exportReport(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const reportKey = Array.isArray(req.params.reportKey) ? req.params.reportKey[0] : req.params.reportKey;
      const format = ((req.query.format as string) || 'xlsx').toLowerCase() as 'xlsx' | 'csv';
      const scope = await getAuthorizedEmployeeScope(req.user!);

      const filters: ReportFilterParams = {
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
        month: req.query.month as string,
        year: req.query.year ? parseInt(req.query.year as string, 10) : undefined,
        department: req.query.department as string | string[] | undefined,
        branch: req.query.branch as string | string[] | undefined,
        designation: req.query.designation as string | string[] | undefined,
        status: req.query.status as string | string[] | undefined,
        attendance: req.query.attendance as string | string[] | undefined,
        groupBy: (req.query.groupBy as 'employee' | 'designation' | undefined) || undefined,
        employeeId: req.query.employeeId as string,
        search: req.query.search as string,
      };

      const { buffer, filename, mimeType } = await ReportsService.exportReport(
        companyId,
        reportKey,
        filters,
        req.user!.role,
        req.user!.employee?.department,
        format,
        scope
      );

      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(buffer);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to export report', 500);
    }
  }
}
