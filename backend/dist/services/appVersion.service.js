import { prisma } from '../config/prisma.js';
import { isValidSemver, compareSemver } from '../utils/semver.js';
import { AuditService } from './audit.service.js';
export class AppVersionService {
    /**
     * Retrieves active version configuration for a given platform.
     * Public endpoint - read-only.
     */
    static async getPublicVersion(platformParam = 'ANDROID', clientVersion) {
        const platform = (platformParam || 'ANDROID').toUpperCase().trim();
        let config = await prisma.appVersion.findUnique({
            where: { platform },
        });
        if (!config) {
            // Fallback defaults from environment or enterprise constants
            config = {
                id: `default_${platform.toLowerCase()}`,
                platform,
                latestVersion: process.env.APP_LATEST_VERSION || '1.0.4',
                minimumSupportedVersion: process.env.APP_MIN_SUPPORTED_VERSION || '1.0.0',
                forceUpdate: false,
                updateUrl: process.env.APP_STORE_URL ||
                    (platform === 'IOS'
                        ? 'https://apps.apple.com/app/id6470000000'
                        : 'https://play.google.com/store/apps/details?id=com.cmk.hrms'),
                title: 'App Update Required',
                message: 'A new version of CMK HRMS is available. Please update to continue using the latest features, security enhancements, and biometric sync.',
                isActive: true,
                createdAt: new Date(),
                updatedAt: new Date(),
            };
        }
        let isUpdateRequired = false;
        let isUpdateAvailable = false;
        if (clientVersion && isValidSemver(clientVersion)) {
            // If client version is lower than minimumSupportedVersion -> mandatory update
            if (compareSemver(clientVersion, config.minimumSupportedVersion) < 0) {
                isUpdateRequired = true;
            }
            else if (config.forceUpdate && compareSemver(clientVersion, config.latestVersion) < 0) {
                // If forceUpdate flag is explicitly enabled and client is behind latestVersion
                isUpdateRequired = true;
            }
            // If client is simply behind latestVersion -> optional update
            if (compareSemver(clientVersion, config.latestVersion) < 0) {
                isUpdateAvailable = true;
            }
        }
        return {
            id: config.id,
            platform: config.platform,
            latestVersion: config.latestVersion,
            minimumSupportedVersion: config.minimumSupportedVersion,
            minSupportedVersion: config.minimumSupportedVersion,
            forceUpdate: Boolean(config.forceUpdate),
            updateUrl: config.updateUrl,
            storeUrl: config.updateUrl,
            title: config.title || 'App Update Required',
            message: config.message,
            isActive: Boolean(config.isActive),
            isUpdateRequired,
            isUpdateAvailable,
            updatedAt: config.updatedAt,
        };
    }
    /**
     * Retrieves all platform version configurations for authorized admins.
     */
    static async getAllVersions() {
        const list = await prisma.appVersion.findMany({
            orderBy: { platform: 'asc' },
        });
        return list;
    }
    /**
     * Updates or creates version configuration for a platform.
     * Admin-only with input validation and audit logging.
     */
    static async updateVersion(actorUser, dto, reqMeta) {
        const platform = (dto.platform || 'ANDROID').toUpperCase().trim();
        if (platform !== 'ANDROID' && platform !== 'IOS') {
            throw new Error("INVALID_PLATFORM: Platform must be either 'ANDROID' or 'IOS'.");
        }
        if (!dto.latestVersion || !isValidSemver(dto.latestVersion)) {
            throw new Error(`INVALID_SEMVER: latestVersion '${dto.latestVersion}' must be a valid semantic version (e.g. 1.0.4).`);
        }
        if (!dto.minimumSupportedVersion || !isValidSemver(dto.minimumSupportedVersion)) {
            throw new Error(`INVALID_SEMVER: minimumSupportedVersion '${dto.minimumSupportedVersion}' must be a valid semantic version (e.g. 1.0.0).`);
        }
        // Ensure minimumSupportedVersion <= latestVersion
        if (compareSemver(dto.minimumSupportedVersion, dto.latestVersion) > 0) {
            throw new Error(`SEMVER_RANGE_ERROR: minimumSupportedVersion (${dto.minimumSupportedVersion}) cannot be greater than latestVersion (${dto.latestVersion}).`);
        }
        if (!dto.updateUrl || typeof dto.updateUrl !== 'string' || !dto.updateUrl.startsWith('http')) {
            throw new Error("INVALID_URL: updateUrl must be a valid HTTP/HTTPS URL to the application store listing.");
        }
        const title = dto.title?.trim() || 'App Update Required';
        const message = dto.message?.trim() ||
            'A newer version of CMK HRMS is available with performance and security enhancements.';
        const forceUpdate = dto.forceUpdate !== undefined ? Boolean(dto.forceUpdate) : true;
        const isActive = dto.isActive !== undefined ? Boolean(dto.isActive) : true;
        const updated = await prisma.appVersion.upsert({
            where: { platform },
            create: {
                platform,
                latestVersion: dto.latestVersion.trim(),
                minimumSupportedVersion: dto.minimumSupportedVersion.trim(),
                forceUpdate,
                updateUrl: dto.updateUrl.trim(),
                title,
                message,
                isActive,
            },
            update: {
                latestVersion: dto.latestVersion.trim(),
                minimumSupportedVersion: dto.minimumSupportedVersion.trim(),
                forceUpdate,
                updateUrl: dto.updateUrl.trim(),
                title,
                message,
                isActive,
            },
        });
        // Also keep legacy app_release_configs in sync so older systems continue working
        try {
            await prisma.appReleaseConfig.upsert({
                where: { platform: platform.toLowerCase() },
                create: {
                    platform: platform.toLowerCase(),
                    latestVersion: dto.latestVersion.trim(),
                    minSupportedVersion: dto.minimumSupportedVersion.trim(),
                    storeUrl: dto.updateUrl.trim(),
                    message,
                },
                update: {
                    latestVersion: dto.latestVersion.trim(),
                    minSupportedVersion: dto.minimumSupportedVersion.trim(),
                    storeUrl: dto.updateUrl.trim(),
                    message,
                },
            });
        }
        catch {
            // non-fatal
        }
        // Record audit trail
        if (actorUser.companyId) {
            await AuditService.record({
                companyId: actorUser.companyId,
                actorId: actorUser.id,
                actorRole: actorUser.role,
                category: 'security',
                action: 'update',
                event: 'APP_VERSION_CONFIG_UPDATED',
                targetType: 'AppVersion',
                targetId: updated.id,
                summary: `Updated mobile app version configuration for ${platform}: Latest ${updated.latestVersion}, Min ${updated.minimumSupportedVersion}, ForceUpdate: ${updated.forceUpdate}`,
                metadata: {
                    platform,
                    latestVersion: updated.latestVersion,
                    minimumSupportedVersion: updated.minimumSupportedVersion,
                    forceUpdate: updated.forceUpdate,
                    updateUrl: updated.updateUrl,
                },
                ipAddress: reqMeta?.ip,
                userAgent: reqMeta?.userAgent,
            });
        }
        return updated;
    }
}
