export interface SendPushOptions {
    userIds: string[];
    title: string;
    body: string;
    data?: Record<string, any>;
    channelId?: string;
    sound?: string | null;
    priority?: 'default' | 'normal' | 'high';
}
export declare class PushService {
    /**
     * Register or update a device push token for a user
     */
    static registerToken(userId: string, companyId: string, token: string, platform?: string): Promise<boolean>;
    /**
     * Unregister / remove a device push token (e.g. on logout)
     */
    static unregisterToken(userId: string, token?: string): Promise<boolean>;
    /**
     * Remove invalid tokens from the database when Expo reports DeviceNotRegistered
     */
    static removeInvalidTokens(tokens: string[]): Promise<void>;
    /**
     * Dispatch push notifications to a set of users using Expo's chunking and batch API
     */
    static sendToUsers(options: SendPushOptions): Promise<number>;
    /**
     * Check delivery receipts after a delay to prune any additional unregistered tokens
     */
    private static scheduleReceiptCheck;
}
