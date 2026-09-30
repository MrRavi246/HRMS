import { Request, Response } from 'express';
export declare class IntegrationController {
    /**
     * POST /api/v1/integrations/heartbeat
     * Periodic health probe from local sync agent
     */
    static heartbeat(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/integrations/attendance/sync
     * Incremental batch ingestion of biometric punch records
     */
    static attendanceSync(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/integrations/devices
     * List all registered biometric integration devices for the company
     */
    static listDevices(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/integrations/devices/:id
     * Get single device details with recent logs and active errors
     */
    static getDevice(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/integrations/devices
     * Register a new office PC / biometric sync device
     */
    static registerDevice(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/integrations/devices/:id/regenerate-key
     * Rotate and regenerate integration token
     */
    static regenerateKey(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PATCH /api/v1/integrations/devices/:id
     * Update device name or status (active / inactive / revoked)
     */
    static updateDevice(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * DELETE /api/v1/integrations/devices/:id
     * Delete integration device registration
     */
    static deleteDevice(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/integrations/devices/:id/sync-request
     * Admin triggered on-demand sync request
     */
    static requestSync(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/integrations/sync-logs
     * Server-side audit sync logs
     */
    static getSyncLogs(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/integrations/sync-errors
     * Unmapped employee codes & failed records
     */
    static getSyncErrors(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/integrations/sync-errors/:id/resolve
     * Mark sync error as resolved
     */
    static resolveSyncError(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
