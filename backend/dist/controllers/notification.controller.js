import { NotificationService } from '../services/notification.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
const idOf = (v) => (Array.isArray(v) ? v[0] : v);
export class NotificationController {
    /**
     * GET /api/v1/notifications — list the authenticated user's notifications (paginated)
     */
    static async index(req, res) {
        try {
            const { companyId, id: userId, role } = req.user;
            const unreadOnly = req.query.unread === 'true';
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const type = req.query.type;
            const result = await NotificationService.getForUser(companyId, userId, {
                unreadOnly,
                page,
                limit,
                type,
                role,
            });
            const unreadCount = await NotificationService.getUnreadCount(companyId, userId, role);
            return sendSuccess(res, {
                ...result,
                unreadCount,
            }, 'Notifications retrieved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to fetch notifications', 500);
        }
    }
    /**
     * GET /api/v1/notifications/unread-count
     */
    static async unreadCount(req, res) {
        try {
            const { companyId, id: userId, role } = req.user;
            const count = await NotificationService.getUnreadCount(companyId, userId, role);
            return sendSuccess(res, { count }, 'Unread count retrieved');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to fetch unread count', 500);
        }
    }
    /**
     * PATCH /api/v1/notifications/:id/read
     */
    static async markRead(req, res) {
        try {
            const { companyId, id: userId } = req.user;
            const id = idOf(req.params.id);
            const result = await NotificationService.markRead(companyId, userId, id);
            return sendSuccess(res, result, 'Notification marked as read');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to mark as read', 500);
        }
    }
    /**
     * PATCH /api/v1/notifications/read-all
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
     * DELETE /api/v1/notifications/:id
     */
    static async delete(req, res) {
        try {
            const { companyId, id: userId } = req.user;
            const id = idOf(req.params.id);
            const result = await NotificationService.deleteNotification(companyId, userId, id);
            return sendSuccess(res, result, 'Notification deleted successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to delete notification', 500);
        }
    }
    /**
     * POST /api/v1/notifications/register-token
     * Register mobile Expo push token for authenticated user
     */
    static async registerToken(req, res) {
        try {
            const { id: userId, companyId } = req.user;
            const { token, platform = 'android' } = req.body;
            if (!token || typeof token !== 'string') {
                return sendError(res, 'Valid push token is required', 400);
            }
            const registered = await NotificationService.registerPushToken(userId, companyId, token, platform);
            if (!registered) {
                return sendError(res, 'Invalid Expo push token format', 400);
            }
            return sendSuccess(res, { registered: true, userId }, 'Push notification token registered successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to register push token', 500, error.message);
        }
    }
    /**
     * POST /api/v1/notifications/unregister-token
     * Remove push token for authenticated user (e.g. on logout)
     */
    static async unregisterToken(req, res) {
        try {
            const userId = req.user.id;
            const { token } = req.body;
            await NotificationService.unregisterPushToken(userId, token);
            return sendSuccess(res, { unregistered: true }, 'Push notification token unregistered successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to unregister push token', 500, error.message);
        }
    }
    /**
     * GET /api/v1/notifications/preferences
     */
    static async getPreferences(req, res) {
        try {
            const userId = req.user.id;
            const preferences = await NotificationService.getPreferences(userId);
            return sendSuccess(res, preferences, 'Notification preferences retrieved');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to fetch preferences', 500);
        }
    }
    /**
     * PUT /api/v1/notifications/preferences
     */
    static async updatePreferences(req, res) {
        try {
            const userId = req.user.id;
            const { waterReminders, engagementMessages, punchConfirmations, leaveUpdates, soundEnabled, waterIntervalMinutes, } = req.body;
            const updated = await NotificationService.updatePreferences(userId, {
                waterReminders,
                engagementMessages,
                punchConfirmations,
                leaveUpdates,
                soundEnabled,
                waterIntervalMinutes: waterIntervalMinutes !== undefined ? parseInt(String(waterIntervalMinutes), 10) : undefined,
            });
            return sendSuccess(res, updated, 'Notification preferences updated successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to update preferences', 500);
        }
    }
}
