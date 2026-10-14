import { Request, Response } from 'express';
export declare class FingerprintController {
    private static getCompanyId;
    /**
     * POST /api/v1/fingerprint/match-punch
     * Match finger template 1:N and automatically execute attendance punch.
     */
    static matchAndPunch(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/fingerprint/match
     * Match finger template 1:N without marking punch (for check / validation).
     */
    static match(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/fingerprint/enroll
     * Enroll a fingerprint for an employee with explicit consent and duplicate check.
     */
    static enroll(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * DELETE /api/v1/fingerprint/enroll/:employeeId
     * Delete biometric fingerprint record for an employee.
     */
    static unenroll(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/fingerprint/enrolled
     * List all enrolled employees with their finger counts.
     */
    static getEnrolled(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/fingerprint/summary
     * Aggregated metrics for HR Dashboard.
     */
    static getSummary(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
