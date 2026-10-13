import { Request, Response } from 'express';
export declare class ReportsController {
    /**
     * GET /reports/catalog
     * Returns list of all available reports grouped into the 6 categories
     */
    static getCatalog(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /reports/data/:reportKey
     * Generates real-time report data with filters and KPI summaries
     */
    static getReportData(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /reports/export/:reportKey
     * Downloads report spreadsheet in Excel (.xlsx) or CSV format
     */
    static exportReport(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
