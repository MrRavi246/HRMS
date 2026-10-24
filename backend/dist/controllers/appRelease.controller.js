import { prisma } from '../config/prisma.js';
import { sendSuccess, sendError } from '../utils/response.js';
export class AppReleaseController {
    /**
     * GET /api/v1/app-release/version?platform=android
     * Public endpoint to check minimum and latest app version requirements
     */
    static async checkVersion(req, res) {
        try {
            const platform = req.query.platform || 'android';
            let config = await prisma.appReleaseConfig.findUnique({
                where: { platform: platform.toLowerCase() },
            });
            if (!config) {
                // Fallback defaults from environment or default constants
                config = {
                    id: 'default_android',
                    platform: 'android',
                    latestVersion: process.env.APP_LATEST_VERSION || '1.0.1',
                    minSupportedVersion: process.env.APP_MIN_SUPPORTED_VERSION || '1.0.0',
                    storeUrl: process.env.APP_STORE_URL ||
                        'https://play.google.com/store/apps/details?id=com.cmk.hrms',
                    message: 'A new version of CMK HRMS is available. Please update to continue using the latest features and security improvements.',
                    createdAt: new Date(),
                    updatedAt: new Date(),
                };
            }
            return sendSuccess(res, {
                platform: config.platform,
                latestVersion: config.latestVersion,
                minSupportedVersion: config.minSupportedVersion,
                storeUrl: config.storeUrl,
                message: config.message,
            }, 'App release version configuration retrieved');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to check app version', 500);
        }
    }
    /**
     * PUT /api/v1/app-release/version (Admin only)
     * Configure app release version requirements
     */
    static async updateVersion(req, res) {
        try {
            const platform = req.body.platform || 'android';
            const { latestVersion, minSupportedVersion, storeUrl, message } = req.body;
            if (!latestVersion || !minSupportedVersion || !storeUrl) {
                return sendError(res, 'latestVersion, minSupportedVersion, and storeUrl are required', 400);
            }
            const updated = await prisma.appReleaseConfig.upsert({
                where: { platform: platform.toLowerCase() },
                create: {
                    platform: platform.toLowerCase(),
                    latestVersion,
                    minSupportedVersion,
                    storeUrl,
                    message: message || null,
                },
                update: {
                    latestVersion,
                    minSupportedVersion,
                    storeUrl,
                    message: message || null,
                },
            });
            return sendSuccess(res, updated, 'App release version updated successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to update app version', 500);
        }
    }
}
