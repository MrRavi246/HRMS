import { Request, Response } from 'express';
export declare class AppReleaseController {
    /**
     * GET /api/v1/app-release/version?platform=android
     * Public endpoint to check minimum and latest app version requirements
     */
    static checkVersion(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PUT /api/v1/app-release/version (Admin only)
     * Configure app release version requirements
     */
    static updateVersion(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
