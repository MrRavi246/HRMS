import { Request, Response } from 'express';
export declare class AppVersionController {
    /**
     * GET /api/v1/app/version
     * Public endpoint to check minimum and latest app version requirements.
     * Query params:
     *   - platform: 'ANDROID' | 'IOS' (default 'ANDROID')
     *   - clientVersion: current installed semver string (optional)
     */
    static getPublicVersion(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/admin/app-version
     * Admin-only endpoint to view active version configuration for all platforms.
     */
    static getAdminVersions(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PUT /api/v1/admin/app-version
     * Admin-only endpoint to configure app versions, minimum supported version, and force update flag.
     */
    static updateAdminVersion(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
