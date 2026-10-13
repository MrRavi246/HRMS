import { Request, Response } from 'express';
export declare class NotificationController {
    /**
     * GET /api/notifications — list the authenticated user's notifications
     */
    static index(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/notifications/unread-count
     */
    static unreadCount(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PATCH /api/notifications/:id/read
     */
    static markRead(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PATCH /api/notifications/read-all
     */
    static markAllRead(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Register mobile Expo push token for authenticated user
     */
    static registerToken(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
