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
        userId: string;
        updatedAt: Date;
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
        userId: string;
        updatedAt: Date;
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
     * Notify substitute colleague that an employee has requested coverage.
     * NOTE: Never includes leave reason text.
     */
    static notifySubstituteRequested(companyId: string, leave: any, applicantName: string, substituteUserId: string): Promise<void>;
    /**
     * Reminder to pending substitute after 24h.
     */
    static notifySubstituteReminder(companyId: string, leave: any, applicantName: string, substituteUserId: string): Promise<void>;
    /**
     * Notify old substitute that coverage was reassigned.
     */
    static notifySubstituteReassigned(companyId: string, leave: any, applicantName: string, oldSubstituteUserId: string): Promise<void>;
    /**
     * Leave approved, forwarded to HR, rejected, declined, or cancelled: notify relevant parties
     */
    static notifyLeaveStatusChange(companyId: string, leave: any, newStatus: string, approverName?: string, rejectionReason?: string): Promise<void>;
    /**
     * Punch in / punch out: notify the employee with confirmation, and notify HR/Admin if setting enables it.
     */
    static notifyPunch(companyId: string, attendanceRecord: any, type: 'in' | 'out', timeStr: string, shiftName?: string): Promise<void>;
    /**
     * Mark all notifications for an entity as resolved/read when an approval/rejection occurs
     */
    static markEntityResolved(companyId: string, entityType: string, entityId: string, specificUserId?: string): Promise<void>;
    /**
     * Fetch live pending HR approvals (punch regularization, expenses, shift permissions, leave requests)
     * so they appear directly in notifications and remain until HR resolves them.
     */
    static getPendingApprovalsForHR(companyId: string): Promise<any[]>;
    static getPendingApprovalsForManager(companyId: string, userId: string): Promise<any[]>;
    /**
     * Notify manager/approvers when shift permission (Late Coming / Early Going) is requested
     */
    static notifyPermissionApplied(companyId: string, permission: any, applicantName: string, approverUserIds: string[]): Promise<void>;
    static getForUser(companyId: string, userId: string, opts?: {
        unreadOnly?: boolean;
        limit?: number;
        page?: number;
        type?: string;
        role?: string;
    }): Promise<{
        notifications: any[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    static getUnreadCount(companyId: string, userId: string, role?: string): Promise<number>;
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
    /**
     * Clears the in-process cooldown for a company so mid-day profile date updates
     * (birthday, joining date, marriage anniversary) dispatch immediately.
     */
    static invalidateCelebrationCache(companyId?: string): void;
    /**
     * Ensures today's celebrations (Birthdays, Work Anniversaries, Marriage Anniversaries)
     * have been dispatched to all active company users, using a short cooldown + in-flight dedupe.
     */
    static ensureTodayCelebrationsForCompany(companyId: string, force?: boolean): Promise<number>;
    /**
     * Scan all active companies (or a single company) and dispatch whole-day in-app,
     * real-time WebSocket, and Expo Push notifications for today's Birthdays, Work Anniversaries,
     * and Marriage Anniversaries. Idempotent per (companyId, celebration.entityId).
     */
    static runDailyCelebrationNotifications(companyIdOverride?: string, force?: boolean): Promise<number>;
    private static dispatchTodayCelebrationsForCompany;
}
