import { Request, Response } from 'express';
export declare class DARController {
    /**
     * Submit or update DAR for an employee
     * POST /api/v1/dar/submit
     */
    static submit(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Get all submitted DARs
     * GET /api/v1/dar
     */
    static getAll(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Get list of pending DARs (employees who haven't submitted)
     * GET /api/v1/dar/pending
     */
    static getPending(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Get DAR submission KPI summary for a given date
     * GET /api/v1/dar/summary
     */
    static getSummary(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Review/Acknowledge/Approve a DAR
     * POST /api/v1/dar/:id/review
     */
    static review(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Reject a DAR and send it back for revision
     * POST /api/v1/dar/:id/reject
     */
    static reject(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Get DAR compliance trends over a date range
     * GET /api/v1/dar/trends
     */
    static getTrends(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Send reminder to an employee for pending DAR
     * POST /api/v1/dar/remind
     */
    static remind(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
