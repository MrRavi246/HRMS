import { Request, Response } from 'express';
export declare class FaceController {
    /**
     * Helper to extract face image buffer or base64 from multipart file or JSON body
     */
    private static extractImageFromRequest;
    /**
     * Strictly resolves companyId from authenticated session.
     * Completely rejects unsafe header spoofing or default-company fallbacks.
     */
    private static getCompanyId;
    /**
     * Helper to parse optional multi-sample images from request
     */
    private static extractAdditionalImagesFromRequest;
    /**
     * Helper to parse guided multi-angle images from request
     */
    private static extractAnglesFromRequest;
    /**
     * POST /api/v1/face/validate-sample
     * Validate a single face sample during guided enrollment before proceeding to next angle.
     * Checks decoding, single face, size, brightness, and SFace embedding extractability.
     */
    static validateSample(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/face/match-punch
     * Main kiosk endpoint: recognizes face and immediately clocks employee IN/OUT
     */
    static matchAndPunch(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/face/match
     * Scan & match face only without punching (used in Admin Enrollment to identify existing employee)
     */
    static match(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/face/enroll
     * Link a face to an existing employee (supports guided multi-angle images)
     */
    static enroll(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/face/employee/create-and-enroll
     * Fast Provisioning: Creates new employee and immediately links face in one action
     */
    static createEmployeeAndEnroll(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * DELETE /api/v1/face/enroll/:employeeId
     * Remove face enrollment
     */
    static unenroll(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/face/enrolled
     * List all employees with face biometric status
     */
    static getEnrolled(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/face/kiosk/register
     * Register tablet / phone as an authorized office kiosk device
     */
    static registerKiosk(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/face/employees
     * List company employees for kiosk directory selection and face linking
     */
    static listEmployees(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/face/summary
     * Overall kiosk enrollment statistics, percentages, and recently enrolled profiles
     */
    static getSummary(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
