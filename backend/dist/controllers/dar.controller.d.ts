import { Request, Response } from 'express';
export declare class DARController {
    /**
     * Submit or update DAR for the authenticated employee.
     * Identity is derived STRICTLY from the authenticated user token.
     * POST /api/v1/dar/submit
     */
    static submit(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Get submitted DARs scoped to caller's role:
     * - Employee: sees ONLY their own DARs
     * - Department Manager: sees team members + own DARs
     * - HR / Super Admin: company-wide
     * GET /api/v1/dar
     */
    static getAll(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Get single DAR by ID
     * GET /api/v1/dar/:id
     */
    static getById(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Get caller's own DAR history
     * GET /api/v1/dar/mine
     */
    static getMine(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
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
     * Managers can ONLY review team members (self-review is forbidden).
     * POST /api/v1/dar/:id/review
     */
    static review(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Reject a DAR and send it back for revision
     * Managers can ONLY reject team members (self-rejection is forbidden).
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
