import https from 'https';
import { prisma } from '../config/prisma.js';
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
}
