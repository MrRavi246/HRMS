import { Request, Response } from 'express';
export declare class ReportsController {
    /**
     * GET /reports/catalog
     * Returns list of all available reports grouped into categories (payroll hidden for department managers)
     */
    static getCatalog(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /reports/data/:reportKey
     * Generates real-time report data with filters and KPI summaries (scoped to direct team for managers)
     */
    static getReportData(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /reports/export/:reportKey
     * Downloads report spreadsheet in Excel (.xlsx) or CSV format (scoped to direct team for managers)
     */
    static exportReport(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
