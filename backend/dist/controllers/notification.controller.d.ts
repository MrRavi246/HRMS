import { Request, Response } from 'express';
export declare class NotificationController {
    /**
     * Register mobile Expo push token for authenticated user
     */
    static registerToken(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
