import { NotificationService } from '../services/notification.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
export class NotificationController {
    /**
     * Register mobile Expo push token for authenticated user
     */
    static async registerToken(req, res) {
        try {
            const userId = req.user.id;
            const { token } = req.body;
            if (!token || typeof token !== 'string') {
                return sendError(res, 'Valid push token is required', 400);
            }
            const registered = NotificationService.registerPushToken(userId, token);
            if (!registered) {
                return sendError(res, 'Invalid Expo push token format', 400);
            }
            return sendSuccess(res, { registered: true, userId }, 'Push notification token registered successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to register push token', 500, error.message);
        }
    }
}
