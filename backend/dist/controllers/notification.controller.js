import { NotificationService } from '../services/notification.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
const idOf = (v) => (Array.isArray(v) ? v[0] : v);
export class NotificationController {
    /**
     * GET /api/notifications — list the authenticated user's notifications
     */
    static async index(req, res) {
        try {
            const { companyId, id: userId } = req.user;
            const notifications = await NotificationService.getForUser(companyId, userId, {
                unreadOnly: req.query.unread === 'true',
                limit: req.query.limit ? parseInt(req.query.limit, 10) : undefined,
            });
            const unreadCount = await NotificationService.getUnreadCount(companyId, userId);
            return sendSuccess(res, { notifications, unreadCount }, 'Notifications retrieved');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to fetch notifications', 500);
        }
    }
    /**
     * GET /api/notifications/unread-count
     */
    static async unreadCount(req, res) {
        try {
            const { companyId, id: userId } = req.user;
            const count = await NotificationService.getUnreadCount(companyId, userId);
            return sendSuccess(res, { count }, 'Unread count retrieved');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to fetch unread count', 500);
        }
    }
    /**
     * PATCH /api/notifications/:id/read
     */
    static async markRead(req, res) {
        try {
            const { companyId, id: userId } = req.user;
            const result = await NotificationService.markRead(companyId, userId, idOf(req.params.id));
            return sendSuccess(res, result, 'Notification marked as read');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to mark as read', 500);
        }
    }
    /**
     * PATCH /api/notifications/read-all
     */
    static async markAllRead(req, res) {
        try {
            const { companyId, id: userId } = req.user;
            const result = await NotificationService.markAllRead(companyId, userId);
            return sendSuccess(res, result, 'All notifications marked as read');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to mark all as read', 500);
        }
    }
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
