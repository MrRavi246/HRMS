import { Request, Response } from 'express';
export declare class DashboardController {
    /** Company-wide aggregation for Super Admin / HR Manager / Admin dashboards. */
    static getOverview(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /** Critical stats (<20ms) for immediate KPI rendering */
    static getOverviewStats(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /** Charts (attendance trend + recruitment funnel) */
    static getOverviewCharts(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /** Department & Branch breakdown */
    static getOverviewDepartments(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /** Recent activity, new joiners, upcoming events */
    static getOverviewActivity(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /** Department / team scoped aggregation for Department Manager dashboard. */
    static getManagerOverview(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /** Self-scoped aggregation for the Employee dashboard. */
    static getMyOverview(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
