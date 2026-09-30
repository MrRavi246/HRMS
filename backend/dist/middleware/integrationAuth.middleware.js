import crypto from 'crypto';
import { prisma } from '../config/prisma.js';
import { sendUnauthorized } from '../utils/response.js';
/**
 * Hash an integration token using SHA-256 for secure database lookup
 */
export function hashIntegrationKey(plainKey) {
    return crypto.createHash('sha256').update(plainKey.trim()).digest('hex');
}
/**
 * Generate a cryptographically secure integration key
 */
export function generateIntegrationKey() {
    const randomHex = crypto.randomBytes(24).toString('hex');
    const plainKey = `cmk_sync_${randomHex}`;
    const keyHash = hashIntegrationKey(plainKey);
    const keyPrefix = plainKey.slice(0, 16);
    return { plainKey, keyHash, keyPrefix };
}
/**
 * Middleware: Authenticate Local Biometric Sync Agent via X-Integration-Key or Authorization Bearer header
 */
export async function authenticateIntegration(req, res, next) {
    try {
        let rawKey;
        const authHeader = req.headers['authorization'];
        if (authHeader && authHeader.startsWith('Bearer ')) {
            rawKey = authHeader.split(' ')[1];
        }
        if (!rawKey) {
            rawKey = req.headers['x-integration-key'];
        }
        if (!rawKey || !rawKey.trim()) {
            return sendUnauthorized(res, 'Integration authentication token required (X-Integration-Key or Authorization: Bearer <key>)');
        }
        const keyHash = hashIntegrationKey(rawKey);
        const device = await prisma.attendanceIntegrationDevice.findFirst({
            where: {
                apiKeyHash: keyHash,
            },
            select: {
                id: true,
                companyId: true,
                deviceId: true,
                deviceName: true,
                status: true,
                syncRequested: true,
            },
        });
        if (!device) {
            return sendUnauthorized(res, 'Invalid integration key. Please check your SYNC_TOKEN configuration.');
        }
        if (device.status !== 'active') {
            return sendUnauthorized(res, `Integration device '${device.deviceId}' is ${device.status}. Contact HR administrator.`);
        }
        // Attach verified integration device and tenant company ID to request
        req.integrationDevice = device;
        req.companyId = device.companyId;
        // Asynchronously record last seen and IP address
        const clientIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || req.ip;
        prisma.attendanceIntegrationDevice.update({
            where: { id: device.id },
            data: {
                lastSeenAt: new Date(),
                ipAddress: clientIp ? String(clientIp).slice(0, 64) : undefined,
            },
        }).catch(() => { });
        next();
    }
    catch (error) {
        return sendUnauthorized(res, 'Integration authentication failed: ' + error.message);
    }
}
