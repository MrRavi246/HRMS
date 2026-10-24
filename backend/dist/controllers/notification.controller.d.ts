import { Request, Response } from 'express';
export declare class NotificationController {
    /**
     * GET /api/v1/notifications — list the authenticated user's notifications (paginated)
     */
    static index(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/notifications/unread-count
     */
    static unreadCount(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PATCH /api/v1/notifications/:id/read
     */
    static markRead(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PATCH /api/v1/notifications/read-all
     */
    static markAllRead(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * DELETE /api/v1/notifications/:id
     */
    static delete(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/notifications/register-token
     * Register mobile Expo push token for authenticated user
     */
    static registerToken(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/notifications/unregister-token
     * Remove push token for authenticated user (e.g. on logout)
     */
    static unregisterToken(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/notifications/preferences
     */
    static getPreferences(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PUT /api/v1/notifications/preferences
     */
    static updatePreferences(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
