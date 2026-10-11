import { Request, Response } from 'express';
export declare class DashboardController {
    /** Company-wide aggregation for Super Admin / HR Manager / Admin dashboards. */
    static getOverview(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /** Department / team scoped aggregation for Department Manager dashboard. */
    static getManagerOverview(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /** Self-scoped aggregation for the Employee dashboard. */
    static getMyOverview(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
