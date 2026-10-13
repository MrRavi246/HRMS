import { Request, Response } from 'express';
export declare class AttendancePermissionController {
    /**
     * Helper to resolve employee ID from request
     */
    private static resolveEmployeeId;
    /**
     * GET /attendance-permissions/my-balance
     * Retrieve employee's Early Going (2 allowed) and Late Coming (3 allowed) quota & pending hours
     */
    static getMyBalance(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /attendance-permissions/apply
     * Apply for Early Going or Late Coming permission
     */
    static apply(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /attendance-permissions
     * List permission requests (for admin, HR, managers or self)
     */
    static list(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PATCH /attendance-permissions/:id/status
     * Reviewer approval / rejection of permission request
     */
    static updateStatus(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * DELETE /attendance-permissions/:id
     * Cancel pending permission request
     */
    static delete(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
