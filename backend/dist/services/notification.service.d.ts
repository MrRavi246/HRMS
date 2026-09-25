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
}
