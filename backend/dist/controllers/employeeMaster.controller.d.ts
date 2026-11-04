import { Request, Response } from 'express';
export declare class EmployeeMasterController {
    /**
     * GET /api/v1/employee-masters/pending-tracker
     * Pending tracker for HR & Admins / Managers (scoped to direct team)
     */
    static getPendingTracker(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/employee-masters/:id or /api/v1/employees/:id/master
     * Get single employee master dossier
     */
    static show(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PUT /api/v1/employee-masters/:id or /api/v1/employees/:id/master
     * Update employee master dossier
     */
    static update(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/employee-masters/:id/verify
     * HR approval or change request
     */
    static verify(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/employee-masters/:id/remind
     * Send reminder nudge to employee
     */
    static remind(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
