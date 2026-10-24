export interface CreateNotificationOptions {
    type: string;
    title: string;
    body?: string;
    data?: Record<string, any>;
    entityType?: string;
    entityId?: string;
    actorName?: string;
    channelId?: string;
}
export declare class NotificationService {
    /**
     * Register or update push token for an authenticated user
     */
    static registerPushToken(userId: string, companyId: string, token: string, platform?: string): Promise<boolean>;
    /**
     * Unregister / remove push token for a user (e.g. on logout)
     */
    static unregisterPushToken(userId: string, token?: string): Promise<boolean>;
    /**
     * Get user notification preferences or default
     */
    static getPreferences(userId: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        waterReminders: boolean;
        engagementMessages: boolean;
        punchConfirmations: boolean;
        leaveUpdates: boolean;
        soundEnabled: boolean;
        waterIntervalMinutes: number;
    }>;
    /**
     * Update user notification preferences
     */
    static updatePreferences(userId: string, data: {
        waterReminders?: boolean;
        engagementMessages?: boolean;
        punchConfirmations?: boolean;
        leaveUpdates?: boolean;
        soundEnabled?: boolean;
        waterIntervalMinutes?: number;
    }): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        waterReminders: boolean;
        engagementMessages: boolean;
        punchConfirmations: boolean;
        leaveUpdates: boolean;
        soundEnabled: boolean;
        waterIntervalMinutes: number;
    }>;
    /**
     * Create an in-app notification for each (unique) recipient, deliver it over
     * Socket.io in real time, and dispatch push notification via Expo Push Service.
     */
    static createForUsers(companyId: string, userIds: (string | undefined | null)[], options: CreateNotificationOptions): Promise<any[]>;
    /**
     * Leave applied: notify the approver(s) (department head / manager / HR).
     */
    static notifyLeaveApplied(companyId: string, leave: any): Promise<void>;
    /**
     * Leave approved, forwarded to HR, or rejected: notify the employee
     */
    static notifyLeaveStatusChange(companyId: string, leave: any, newStatus: string, approverName?: string, rejectionReason?: string): Promise<void>;
    /**
     * Punch in / punch out: notify the employee with confirmation, and notify HR/Admin if setting enables it.
     */
    static notifyPunch(companyId: string, attendanceRecord: any, type: 'in' | 'out', timeStr: string, shiftName?: string): Promise<void>;
    static getForUser(companyId: string, userId: string, opts?: {
        unreadOnly?: boolean;
        limit?: number;
        page?: number;
        type?: string;
    }): Promise<{
        notifications: {
            type: string;
            id: string;
            companyId: string;
            createdAt: Date;
            data: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
            userId: string;
            title: string;
            body: string | null;
            entityType: string | null;
            entityId: string | null;
            actorName: string | null;
            isRead: boolean;
            readAt: Date | null;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    static getUnreadCount(companyId: string, userId: string): Promise<number>;
    static markRead(companyId: string, userId: string, id: string): Promise<{
        id: string;
        isRead: boolean;
        readAt: Date;
    }>;
    static markAllRead(companyId: string, userId: string): Promise<{
        success: boolean;
        readAt: Date;
    }>;
    static deleteNotification(companyId: string, userId: string, id: string): Promise<{
        id: string;
        deleted: boolean;
    }>;
    /**
     * Send notification to employee when new payslip is generated
     */
    static notifyPayslipGenerated(employeeId: string, month: string, year: number, netSalary: number): Promise<void>;
    /**
     * Scan for tasks due within 24h and create task_due_soon notifications
     */
    static runDeadlineReminders(): Promise<number>;
}
