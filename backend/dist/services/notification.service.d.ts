export interface PushMessage {
    to: string;
    title: string;
    body: string;
    data?: Record<string, any>;
    sound?: 'default' | null;
    priority?: 'default' | 'normal' | 'high';
    channelId?: string;
}
export declare class NotificationService {
    /**
     * Register or update push token for an authenticated user
     */
    static registerPushToken(userId: string, token: string): boolean;
    /**
     * Retrieve push token for a user
     */
    static getPushToken(userId: string): string | undefined;
    /**
     * Dispatch an Expo Push Notification to a mobile client
     */
    static sendExpoPushNotification(message: PushMessage): Promise<boolean>;
    /**
     * Send notification to employee when their leave request status changes
     */
    static notifyLeaveStatusChange(leaveRequest: any, newStatus: string): Promise<void>;
    /**
     * Send notification to employee when new payslip is generated
     */
    static notifyPayslipGenerated(employeeId: string, month: string, year: number, netSalary: number): Promise<void>;
    /**
     * Create an in-app notification for each (unique) recipient, deliver it over
     * Socket.io in real time, and best-effort push to any registered mobile device.
     */
    static createForUsers(companyId: string, userIds: (string | undefined | null)[], data: {
        type: string;
        title: string;
        body?: string;
        entityType?: string;
        entityId?: string;
        actorName?: string;
    }): Promise<any[]>;
    static getForUser(companyId: string, userId: string, opts?: {
        unreadOnly?: boolean;
        limit?: number;
    }): Promise<{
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
    }[]>;
    static getUnreadCount(companyId: string, userId: string): Promise<number>;
    static markRead(companyId: string, userId: string, id: string): Promise<{
        id: string;
        isRead: boolean;
    }>;
    static markAllRead(companyId: string, userId: string): Promise<{
        success: boolean;
    }>;
    /**
     * Resolve the recipient User ids for a task (lead + members + creator).
     */
    private static resolveTaskRecipients;
    /**
     * Scan for tasks due within 24h and create `task_due_soon` notifications
     * (deduplicated — at most one per task per ~day). Intended to run hourly.
     */
    static runDeadlineReminders(): Promise<number>;
}
