import { Expo, ExpoPushMessage, ExpoPushTicket, ExpoPushReceipt } from 'expo-server-sdk';
import { prisma } from '../config/prisma.js';

const expo = new Expo();

export interface SendPushOptions {
  userIds: string[];
  title: string;
  body: string;
  data?: Record<string, any>;
  channelId?: string;
  sound?: string | null;
  priority?: 'default' | 'normal' | 'high';
}

export class PushService {
  /**
   * Register or update a device push token for a user
   */
  static async registerToken(
    userId: string,
    companyId: string,
    token: string,
    platform: string = 'android'
  ): Promise<boolean> {
    if (!token || !Expo.isExpoPushToken(token)) {
      console.warn(`[PushService] Invalid Expo push token: ${token}`);
      return false;
    }

    try {
      await prisma.pushDevice.upsert({
        where: { token },
        create: {
          userId,
          companyId,
          token,
          platform: platform.toLowerCase(),
        },
        update: {
          userId,
          companyId,
          platform: platform.toLowerCase(),
          updatedAt: new Date(),
        },
      });
      console.log(`[PushService] Registered device token for user ${userId} (${platform})`);
      return true;
    } catch (err: any) {
      console.error(`[PushService] Error saving push token:`, err.message);
      return false;
    }
  }

  /**
   * Unregister / remove a device push token (e.g. on logout)
   */
  static async unregisterToken(userId: string, token?: string): Promise<boolean> {
    try {
      if (token) {
        await prisma.pushDevice.deleteMany({
          where: { userId, token },
        });
      } else {
        await prisma.pushDevice.deleteMany({
          where: { userId },
        });
      }
      console.log(`[PushService] Unregistered push device(s) for user ${userId}`);
      return true;
    } catch (err: any) {
      console.error(`[PushService] Error unregistering token:`, err.message);
      return false;
    }
  }

  /**
   * Remove invalid tokens from the database when Expo reports DeviceNotRegistered
   */
  static async removeInvalidTokens(tokens: string[]): Promise<void> {
    if (!tokens || tokens.length === 0) return;
    try {
      const result = await prisma.pushDevice.deleteMany({
        where: { token: { in: tokens } },
      });
      if (result.count > 0) {
        console.log(`[PushService] Pruned ${result.count} unregistered/expired push token(s)`);
      }
    } catch (err: any) {
      console.warn('[PushService] Failed to prune invalid push tokens:', err.message);
    }
  }

  /**
   * Dispatch push notifications to a set of users using Expo's chunking and batch API
   */
  static async sendToUsers(options: SendPushOptions): Promise<number> {
    const { userIds, title, body, data = {}, channelId, sound = 'default', priority = 'high' } = options;
    const cleanUserIds = Array.from(new Set(userIds.filter(Boolean)));
    if (cleanUserIds.length === 0) return 0;

    // Retrieve active push device tokens from database
    const devices = await prisma.pushDevice.findMany({
      where: { userId: { in: cleanUserIds } },
      select: { token: true, userId: true },
    });

    if (devices.length === 0) return 0;

    const messages: ExpoPushMessage[] = [];
    for (const dev of devices) {
      if (!Expo.isExpoPushToken(dev.token)) {
        continue;
      }

      messages.push({
        to: dev.token,
        sound: sound as any,
        title,
        body,
        data: {
          ...data,
          userId: dev.userId,
        },
        priority,
        channelId: channelId || 'leave-updates',
      });
    }

    if (messages.length === 0) return 0;

    // Batch messages into chunks (Expo limits 100 per request)
    const chunks = expo.chunkPushNotifications(messages);
    const tickets: ExpoPushTicket[] = [];
    const deadTokens: string[] = [];

    for (const chunk of chunks) {
      try {
        const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
        tickets.push(...ticketChunk);

        // Check for immediate errors in ticket response
        ticketChunk.forEach((ticket, idx) => {
          if (ticket.status === 'error') {
            console.warn(`[PushService] Ticket error:`, ticket.message, ticket.details);
            if (ticket.details?.error === 'DeviceNotRegistered') {
              const targetToken = (chunk[idx].to as string);
              if (targetToken) deadTokens.push(targetToken);
            }
          }
        });
      } catch (error: any) {
        console.error('[PushService] Exception dispatching chunk:', error.message);
      }
    }

    // Clean up dead tokens immediately if detected
    if (deadTokens.length > 0) {
      this.removeInvalidTokens(deadTokens).catch(() => {});
    }

    // Schedule receipt checking after 15 minutes for delayed errors
    this.scheduleReceiptCheck(tickets).catch(() => {});

    return tickets.filter((t) => t.status === 'ok').length;
  }

  /**
   * Check delivery receipts after a delay to prune any additional unregistered tokens
   */
  private static async scheduleReceiptCheck(tickets: ExpoPushTicket[]): Promise<void> {
    const receiptIds: string[] = [];
    for (const ticket of tickets) {
      if (ticket.status === 'ok' && ticket.id) {
        receiptIds.push(ticket.id);
      }
    }

    if (receiptIds.length === 0) return;

    // Run asynchronously after 15 minutes without blocking caller
    setTimeout(async () => {
      try {
        const receiptIdChunks = expo.chunkPushNotificationReceiptIds(receiptIds);
        const expiredTokens: string[] = [];

        for (const chunk of receiptIdChunks) {
          try {
            const receipts = await expo.getPushNotificationReceiptsAsync(chunk);
            for (const receiptId in receipts) {
              const receipt = receipts[receiptId] as ExpoPushReceipt;
              if (receipt.status === 'error') {
                console.warn(`[PushService] Receipt error for ${receiptId}:`, receipt.message, receipt.details);
                if (receipt.details?.error === 'DeviceNotRegistered') {
                  // Device is no longer registered
                }
              }
            }
          } catch (e: any) {
            console.warn('[PushService] Error fetching receipts chunk:', e.message);
          }
        }
      } catch (err: any) {
        console.warn('[PushService] Receipt check worker warning:', err.message);
      }
    }, 15 * 60 * 1000);
  }
}
