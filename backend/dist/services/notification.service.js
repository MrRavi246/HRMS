import https from 'https';
import { prisma } from '../config/prisma.js';
import { SocketService } from './socket.service.js';
// In-memory token cache for authenticated mobile devices
const userPushTokens = new Map();
export class NotificationService {
    /**
     * Register or update push token for an authenticated user
     */
    static registerPushToken(userId, token) {
        if (token && (token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken['))) {
            userPushTokens.set(userId, token);
            console.log(`[NotificationService] Registered push token for user ${userId}`);
            return true;
        }
        return false;
    }
    /**
     * Retrieve push token for a user
     */
    static getPushToken(userId) {
        return userPushTokens.get(userId);
    }
    /**
     * Dispatch an Expo Push Notification to a mobile client
     */
    static async sendExpoPushNotification(message) {
        if (!message.to || (!message.to.startsWith('ExponentPushToken[') && !message.to.startsWith('ExpoPushToken['))) {
            return false;
        }
        return new Promise((resolve) => {
            try {
                const payload = JSON.stringify({
                    to: message.to,
                    title: message.title,
                    body: message.body,
                    data: message.data || {},
                    sound: message.sound || 'default',
                    priority: message.priority || 'high',
                    channelId: message.channelId || 'hrms_notifications',
                });
                const req = https.request('https://exp.host/--/api/v2/push/send', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'Accept-Encoding': 'gzip, deflate',
                        'Content-Length': Buffer.byteLength(payload),
                    },
                }, (res) => {
                    let data = '';
                    res.on('data', (chunk) => (data += chunk));
                    res.on('end', () => {
                        resolve(res.statusCode === 200);
                    });
                });
                req.on('error', (err) => {
                    console.warn('[NotificationService] Push delivery error:', err.message);
                    resolve(false);
                });
                req.write(payload);
                req.end();
            }
            catch (err) {
                console.warn('[NotificationService] Exception sending push:', err.message);
                resolve(false);
            }
        });
    }
    /**
     * Send notification to employee when their leave request status changes
     */
    static async notifyLeaveStatusChange(leaveRequest, newStatus) {
        try {
            const employeeId = leaveRequest?.employeeId;
            if (!employeeId)
                return;
            const employee = await prisma.employee.findUnique({
                where: { id: employeeId },
                include: { user: true },
            });
            if (!employee?.user)
                return;
            const formattedStatus = (newStatus || '').replace('_', ' ').toUpperCase();
            console.log(`[NotificationService] Leave status for ${employee.user.name}: ${formattedStatus}`);
            const pushToken = this.getPushToken(employee.userId);
            if (pushToken) {
                const notifBody = newStatus === 'rejected' && leaveRequest.rejectionReason
                    ? `Your leave request for ${leaveRequest.days || 1} day(s) was declined. Remarks: "${leaveRequest.rejectionReason}".`
                    : `Your leave request for ${leaveRequest.days || 1} day(s) is now ${formattedStatus}.`;
                await this.sendExpoPushNotification({
                    to: pushToken,
                    title: newStatus === 'rejected' ? 'Leave Request Declined' : 'Leave Request Update',
                    body: notifBody,
                    data: {
                        type: 'leave_status',
                        leaveId: leaveRequest.id,
                        status: newStatus,
                    },
                });
            }
        }
        catch (err) {
            console.warn('[NotificationService] notifyLeaveStatusChange error:', err.message);
        }
    }
    /**
     * Send notification to employee when new payslip is generated
     */
    static async notifyPayslipGenerated(employeeId, month, year, netSalary) {
        try {
            const emp = await prisma.employee.findUnique({
                where: { id: employeeId },
                include: { user: true },
            });
            if (!emp?.user)
                return;
            console.log(`[NotificationService] Payslip generated for ${emp.user.name}: ${month} ${year} (₹${netSalary.toLocaleString('en-IN')})`);
            const pushToken = this.getPushToken(emp.userId);
            if (pushToken) {
                await this.sendExpoPushNotification({
                    to: pushToken,
                    title: 'Payslip Available',
                    body: `Your payslip for ${month} ${year} of ₹${netSalary.toLocaleString('en-IN')} has been generated.`,
                    data: {
                        type: 'payslip_generated',
                        month,
                        year,
                        employeeId,
                    },
                });
            }
        }
        catch (err) {
            console.warn('[NotificationService] notifyPayslipGenerated error:', err.message);
        }
    }
    // ==================== Persistent in-app notifications ====================
    /**
     * Create an in-app notification for each (unique) recipient, deliver it over
     * Socket.io in real time, and best-effort push to any registered mobile device.
     */
    static async createForUsers(companyId, userIds, data) {
        const unique = Array.from(new Set(userIds.filter((u) => !!u)));
        if (unique.length === 0)
            return [];
        const created = [];
        for (const userId of unique) {
            try {
                const notif = await prisma.notification.create({
                    data: {
                        companyId,
                        userId,
                        type: data.type,
                        title: data.title,
                        body: data.body || null,
                        entityType: data.entityType || null,
                        entityId: data.entityId || null,
                        actorName: data.actorName || null,
                    },
                });
                SocketService.emitNotification(userId, notif);
                created.push(notif);
                const token = this.getPushToken(userId);
                if (token) {
                    this.sendExpoPushNotification({
                        to: token,
                        title: data.title,
                        body: data.body || data.title,
                        data: { type: data.type, entityType: data.entityType, entityId: data.entityId },
                    }).catch(() => { });
                }
            }
            catch (err) {
                console.warn('[NotificationService] createForUsers error:', err.message);
            }
        }
        return created;
    }
    static async getForUser(companyId, userId, opts = {}) {
        const where = { companyId, userId };
        if (opts.unreadOnly)
            where.isRead = false;
        return prisma.notification.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            take: opts.limit ?? 30,
        });
    }
    static async getUnreadCount(companyId, userId) {
        return prisma.notification.count({ where: { companyId, userId, isRead: false } });
    }
    static async markRead(companyId, userId, id) {
        await prisma.notification.updateMany({
            where: { id, companyId, userId },
            data: { isRead: true },
        });
        return { id, isRead: true };
    }
    static async markAllRead(companyId, userId) {
        await prisma.notification.updateMany({
            where: { companyId, userId, isRead: false },
            data: { isRead: true },
        });
        return { success: true };
    }
    /**
     * Resolve the recipient User ids for a task (lead + members + creator).
     */
    static async resolveTaskRecipients(task) {
        const employeeIds = new Set();
        if (task.assignedToId)
            employeeIds.add(task.assignedToId);
        (task.assignees || []).forEach((a) => employeeIds.add(a.employeeId));
        const employees = employeeIds.size
            ? await prisma.employee.findMany({
                where: { id: { in: Array.from(employeeIds) } },
                select: { userId: true },
            })
            : [];
        const userIds = employees.map((e) => e.userId);
        if (task.createdById)
            userIds.push(task.createdById);
        return userIds;
    }
    /**
     * Scan for tasks due within 24h and create `task_due_soon` notifications
     * (deduplicated — at most one per task per ~day). Intended to run hourly.
     */
    static async runDeadlineReminders() {
        const now = new Date();
        const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        const dedupeSince = new Date(now.getTime() - 20 * 60 * 60 * 1000);
        const tasks = await prisma.task.findMany({
            where: {
                isDeleted: false,
                status: { notIn: ['completed', 'closed'] },
                deadline: { gte: now, lte: in24h },
            },
            include: { assignees: { select: { employeeId: true } } },
        });
        let notified = 0;
        for (const task of tasks) {
            const existing = await prisma.notification.findFirst({
                where: {
                    entityId: task.id,
                    type: 'task_due_soon',
                    createdAt: { gte: dedupeSince },
                },
                select: { id: true },
            });
            if (existing)
                continue;
            const recipients = await this.resolveTaskRecipients(task);
            const dueStr = task.deadline ? new Date(task.deadline).toLocaleDateString('en-GB') : 'soon';
            await this.createForUsers(task.companyId, recipients, {
                type: 'task_due_soon',
                title: 'Task due within 24 hours',
                body: `"${task.title}" is due ${dueStr}.`,
                entityType: 'task',
                entityId: task.id,
            });
            notified += 1;
        }
        return notified;
    }
}
